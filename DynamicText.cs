using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;

// Only literal, anchored templates with numeric slots. No game state is modified.
public sealed class DynamicText {
    sealed class Rule {
        public string prefix, target;
        public Regex pattern;
    }
    readonly Dictionary<char,List<Rule>> byFirst = new Dictionary<char,List<Rule>>();
    static readonly Regex Slot = new Regex(@"\{([0-9]+|runRoaches|perkTime[0-9]+)\}");
    const string Number = @"[-+−]?\d+(?:[.,:’'\u00a0\u202f ]\d+)*";
    const string Clock = @"(?:(?:D:\d+ )?H:\d+ )?M:\d+ S:\d+(?:[.,]\d+)?";
    static readonly Regex Page = new Regex(@" \([0-9]+/[0-9]+\)\z");
    readonly Dictionary<string,string> pageLabels = new Dictionary<string,string>();
    readonly Dictionary<string,string> texts;
    readonly Dictionary<string,string> cardTitles=new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
    // Perk.GetDescription expands stat tokens and +/- markers before the UI receives the tooltip.
    static readonly Regex perkSlot = new Regex(@"\{(?:/?%|\^s)?[A-Za-z_][\w-]*\}");
    readonly DynamicText perkEffects;
    readonly Dictionary<string,string> documentPages = new Dictionary<string,string>(StringComparer.Ordinal);
    static readonly Regex DocumentFlag = new Regex(@"\{flagData:([\w-]+)\}");
    readonly List<(string prefix, Regex pattern, string target)> flaggedPages =
        new List<(string, Regex, string)>();

    void AddFlaggedPage(string source,string target) {
        var tokens=DocumentFlag.Matches(source);
        if(tokens.Count==0)return;
        var ids=new Dictionary<string,int>();
        string prefix=source.Substring(0,tokens[0].Index);
        if(prefix.Length<8 || DocumentFlag.Matches(target).Cast<Match>().Any(m=>!source.Contains(m.Value)))return;
        string pattern=@"\A";
        int offset=0;
        foreach(Match token in tokens) {
            pattern+=Regex.Escape(source.Substring(offset,token.Index-offset));
            if(ids.TryGetValue(token.Value,out int existing))pattern+=@"\k<f"+existing+">";
            else {
                int id=ids.Count;
                ids.Add(token.Value,id);
                pattern+="(?<f"+id+">[0-9]{1,32})";
            }
            offset=token.Index+token.Length;
        }
        if(ids.Keys.Any(key=>!target.Contains(key)))return;
        pattern+=Regex.Escape(source.Substring(offset))+@"\z";
        target=DocumentFlag.Replace(target,m=>""+ids[m.Value]+"");
        flaggedPages.Add((prefix,new Regex(pattern,RegexOptions.CultureInvariant,TimeSpan.FromMilliseconds(25)),target));
    }

    bool TryFlaggedPage(string page,out string output) {
        output=page;
        foreach(var entry in flaggedPages) {
            if(!page.StartsWith(entry.prefix,StringComparison.Ordinal))continue;
            var match=entry.pattern.Match(page);
            if(!match.Success)continue;
            output=Regex.Replace(entry.target,@"([0-9]+)",m=>match.Groups["f"+m.Groups[1].Value].Value);
            return true;
        }
        return false;
    }
    static string PageKey(string text) => text.Replace("\r\n","\n").Trim();
    static string Markers(string text) {
        return text.Trim().Replace("(+)","<color=\"grey\">+ </color>").Replace("(-)","<color=#915757>- </color>");
    }
    static Dictionary<string,string> PerkTemplates(Dictionary<string,string> entries) {
        var result=new Dictionary<string,string>();
        foreach(var pair in entries) {
            if(pair.Key.Length>1024 || !(pair.Key.Contains("(+)") || pair.Key.Contains("(-)") || perkSlot.IsMatch(pair.Key))) continue;
            string source=Markers(pair.Key).Replace("\r\n","\n");
            string target=Markers(pair.Value).Replace("\r\n","\n");
            AddPerkTemplate(result,source,target);
            var sourceLines=source.Split('\n');
            var targetLines=target.Split('\n');
            if(sourceLines.Length!=targetLines.Length)continue;
            for(int i=0;i<sourceLines.Length;i++) {
                string from=sourceLines[i].Trim(), to=targetLines[i].Trim();
                if(from.StartsWith("dm{",StringComparison.Ordinal))continue;
                if(from.StartsWith("[$",StringComparison.Ordinal) || from.StartsWith("[@",StringComparison.Ordinal)) {
                    if(!to.StartsWith(from.Substring(0,2),StringComparison.Ordinal) || !to.EndsWith("]") || !from.EndsWith("]"))continue;
                    from=from.Substring(2,from.Length-3);
                    to=to.Substring(2,to.Length-3);
                }
                if(from.Length!=0 && to.Length!=0) AddPerkTemplate(result,from,to);
            }
        }
        return result;
    }

    static void AddPerkTemplate(Dictionary<string,string> result,string source,string target) {
        var ids=new Dictionary<string,int>();
        Func<Match,string> slot=m=>(m.Value.StartsWith("{^s",StringComparison.Ordinal)?"perkTime":"")+ids[m.Value];
        string key=perkSlot.Replace(source,m=>{
            if(!ids.ContainsKey(m.Value))ids[m.Value]=ids.Count;
            return "{"+slot(m)+"}";
        });
        string value=perkSlot.Replace(target,m=>ids.ContainsKey(m.Value)?"{"+slot(m)+"}":m.Value);
        // Several perks reuse the same rendered effect with different wording in the catalog.
        // Keep the first value for the shared fallback. Exact descriptions still take priority.
        if(!result.ContainsKey(key))result.Add(key,value);
    }

    string PerkDescription(string description) {
        if(texts.TryGetValue(description,out var effect) || perkEffects.texts.TryGetValue(description,out effect)
            || perkEffects.TryRule(description,out effect)) return effect;
        var lines=description.Split('\n');
        for(int i=0;i<lines.Length;i++) {
            string key=lines[i].Trim();
            if(key.Length>0 && (perkEffects.texts.TryGetValue(key,out effect) || perkEffects.TryRule(key,out effect)))
                lines[i]=lines[i].Replace(key,effect);
        }
        return string.Join("\n",lines);
    }

    string PerkTitle(string title) {
        int separator=title.IndexOf('\n');
        if(separator>0) {
            string kind=title.Substring(0,separator).TrimEnd('\r');
            if(kind=="Trinket" || kind=="Binding")
                return Field(kind)+title.Substring(kind.Length,separator+1-kind.Length)+Field(title.Substring(separator+1));
        }
        string translated=Field(title);
        if(translated!=title)return translated;
        foreach(string prefix in new[]{"Binding ","Trinket "}) {
            if(!title.StartsWith(prefix,StringComparison.Ordinal))continue;
            string name=title.Substring(prefix.Length);
            string value=Field(name);
            if(name!=value)return value;
        }
        return title;
    }
    static readonly Regex perkHover = new Regex(
        @"\A<b>((?:<[^>\r\n]+>)*)([^<\r\n]+(?:\r?\n[^<\r\n]+)?)((?:</[^>\r\n]+>)*)</b>\r?\n",
        RegexOptions.CultureInvariant, TimeSpan.FromMilliseconds(50));
    bool TryPerkHover(string input,out string output) {
        output=input;
        if(perkEffects==null || !input.StartsWith("<b>",StringComparison.Ordinal)) return false;
        var header=perkHover.Match(input);
        if(!header.Success) return false;
        var title=header.Groups[2];
        string effect=PerkDescription(input.Substring(header.Length));
        output=input.Substring(0,title.Index)+PerkTitle(title.Value)+
            input.Substring(title.Index+title.Length,header.Length-title.Index-title.Length)+effect;
        return output!=input;
    }
    static readonly Regex perkTitleMarkup = new Regex(@"\A((?:<[^>]+>)*)([^<]+)((?:</[^>]+>)*)\z");
    static readonly Regex perkStackCount = new Regex(@"</color>(<color=grey> \(\d+\))\n<color=#C7C7C7>");
    bool TryPerk(string input,out string output) {
        output=input;
        if(perkEffects==null || !(input.StartsWith("<color=#",StringComparison.Ordinal) || input.StartsWith("<color=\"white\">",StringComparison.Ordinal))) return false;
        var stack=perkStackCount.Match(input);
        string original=input;
        if(stack.Success)input=input.Remove(stack.Groups[1].Index,stack.Groups[1].Length);
        const string middle="</color>\n<color=#C7C7C7>", lore="<color=\"grey\"><size=12><i>\n<i>";
        int start=input.IndexOf('>')+1;
        int divider=input.IndexOf(middle,StringComparison.OrdinalIgnoreCase);
        if(start==0 || divider<=start || !input.EndsWith("</color>",StringComparison.Ordinal)) return false;
        int offset=divider+middle.Length, end=input.Length-8;
        if(end<offset) return false;
        int split=input.IndexOf(lore,offset,StringComparison.Ordinal);
        string effect=PerkDescription(input.Substring(offset,(split<0?end:split)-offset));
        string title=input.Substring(start,divider-start);
        var decorated=perkTitleMarkup.Match(title);
        string rendered=decorated.Success
            ? decorated.Groups[1].Value+PerkTitle(decorated.Groups[2].Value)+decorated.Groups[3].Value
            : PerkTitle(title);
        output=input.Substring(0,start)+rendered.Replace("\r","").Replace("\n"," ").Replace("  "," ")+
            "</color>"+stack.Groups[1].Value+input.Substring(divider+8,middle.Length-8)+effect;
        if(split>=0) output+=lore+Field(input.Substring(split+lore.Length,end-split-lore.Length));
        output+="</color>";
        return output!=original;
    }
    public DynamicText(Dictionary<string,string> entries) : this(entries,true) {}
    DynamicText(Dictionary<string,string> entries,bool buildPerks) {
        if(buildPerks) perkEffects=new DynamicText(PerkTemplates(entries),false);
        texts=entries;
        if(buildPerks) {
            var ambiguous=new HashSet<string>(StringComparer.Ordinal);
            foreach(var pair in entries) {
                if(!pair.Key.Contains('\n')) continue;
                var source=pair.Key.Split(new[]{"</page>"},StringSplitOptions.None);
                var target=pair.Value.Split(new[]{"</page>"},StringSplitOptions.None);
                if(source.Length!=target.Length) continue;
                for(int i=0;i<source.Length;i++) {
                    string key=PageKey(source[i]);
                    if(key.Length==0 || ambiguous.Contains(key)) continue;
                    if(documentPages.TryGetValue(key,out var existing) && existing!=target[i]) {
                        ambiguous.Add(key);
                        documentPages.Remove(key);
                    } else documentPages[key]=target[i];
                    if(pair.Key.Contains("{flagData:"))AddFlaggedPage(key,target[i]);
                }
            }
        }
        foreach(var entry in entries) {
            if(entry.Key.Length<=160 && !entry.Key.Contains("<")) {
                string existing;
                if(cardTitles.TryGetValue(entry.Key,out existing) && !String.Equals(existing,entry.Value,StringComparison.OrdinalIgnoreCase))
                    cardTitles[entry.Key]=null;
                else cardTitles[entry.Key]=entry.Value;
            }
            // Manual first-page entries can supply the label even without a standalone key.
            if(entry.Key.EndsWith(")",StringComparison.Ordinal)) {
                var page=Page.Match(entry.Key);
                if(page.Success && entry.Value.EndsWith(page.Value,StringComparison.Ordinal))
                    pageLabels[entry.Key.Substring(0,page.Index)]=entry.Value.Substring(0,entry.Value.Length-page.Length);
            }
            var slots=Slot.Matches(entry.Key);
            if(slots.Count==0 || slots.Count>6 || entry.Key.Length>512) continue;
            var targetSlots=Slot.Matches(entry.Value);
            if(targetSlots.Count!=slots.Count) continue;
            var ids=new HashSet<string>();
            string pattern=@"\A";
            int start=0;
            foreach(Match slot in slots) {
                var id="v"+slot.Groups[1].Value;
                pattern+=Regex.Escape(entry.Key.Substring(start,slot.Index-start));
                string token=slot.Groups[1].Value.StartsWith("perkTime",StringComparison.Ordinal) ? Number+@"(?: ?[A-Za-z]+)?" : entry.Key.StartsWith("Date: ",StringComparison.Ordinal)?@"\d[\d./: -]{0,48}(?: AM| PM)?":Clock+"|"+Number;
                pattern+=ids.Add(id)?"(?<"+id+">"+token+")":@"\k<"+id+">";
                start=slot.Index+slot.Length;
            }
            bool valid=true;
            foreach(Match m in targetSlots) if(!ids.Contains("v"+m.Groups[1].Value)) valid=false;
            if(!valid || !Regex.IsMatch(Slot.Replace(entry.Key,""),@"[A-Za-z]")) continue;
            pattern+=Regex.Escape(entry.Key.Substring(start))+@"\z";
            var rule=new Rule { prefix=entry.Key.Substring(0,slots[0].Index), target=entry.Value,
                pattern=new Regex(pattern,RegexOptions.CultureInvariant,TimeSpan.FromMilliseconds(15)) };
            char first=rule.prefix.Length==0?'\0':rule.prefix[0];
            List<Rule> rules;
            if(!byFirst.TryGetValue(first,out rules)) byFirst[first]=rules=new List<Rule>();
            rules.Add(rule);
        }
    }
    // These labels are concatenated with live values before reaching TMP.
    static readonly string[] prefixes = {
        "BEST CLIMB - ", "<color=yellow>New Best Time: ", "<color=red>New Time: ",
        "<color=grey>Dev Time Beaten (", "<color=#89501A>[ROACH MODE] ",
        "<color=#FF8AFF>Trinket\n<shimmer s=0.1>",
        "<color=#808080>Binding\n<shimmer s=0.1><shake a=0.01>"
    };
    // Trinket.GetDescription emits both animated and plain versions of the same fields.
    static readonly Regex equipment = new Regex(
        @"\A<color=grey>(Trinket|Binding):</color> (<color=(?:#FF8AFF|red)>)(<shimmer s=0\.1>)?([^<]+?)(</shimmer>)?(\. </color>|</color>\. )(<shake a=0\.01>)?(.*?)(</shake>)?\n<color=grey>(.*)</color>\z",
        RegexOptions.Singleline | RegexOptions.CultureInvariant, TimeSpan.FromMilliseconds(50));
    static readonly Regex lockedEquipment = new Regex(
        @"\A<color=grey>(Locked (?:Trinket|Binding)): </color>(<color=(?:#FF8AFF|red)>)(<shimmer s=0\.1>)?([^<]+)(</shimmer>)?</color>(.*)\z",
        RegexOptions.Singleline | RegexOptions.CultureInvariant, TimeSpan.FromMilliseconds(50));
    string Field(string key) {
        string value;
        return texts.TryGetValue(key,out value) ? value : key;
    }
    bool TryEquipment(string input,out string output) {
        output=input;
        if(!input.StartsWith("<color=grey>",StringComparison.Ordinal)) return false;
        var match=equipment.Match(input);
        if(match.Success) {
            var g=match.Groups;
            output="<color=grey>"+Field(g[1].Value)+":</color> "+g[2].Value+g[3].Value+
                Field(g[4].Value)+g[5].Value+g[6].Value+g[7].Value+Field(g[8].Value)+
                g[9].Value+"\n<color=grey>"+Field(g[10].Value)+"</color>";
        } else {
            match=lockedEquipment.Match(input);
            if(!match.Success) return false;
            var g=match.Groups;
            string tail=g[6].Value;
            const string prefix="\n<color=grey>Unlock Requirement: ";
            string translated=Field(prefix);
            string current=tail.StartsWith(prefix,StringComparison.Ordinal)?prefix:translated;
            if(tail.StartsWith(current,StringComparison.Ordinal) && tail.EndsWith("</color>",StringComparison.Ordinal)
                && tail.Length>=current.Length+8) {
                string hint=tail.Substring(current.Length,tail.Length-current.Length-8);
                var page=Page.Match(hint);
                tail=translated+(page.Success?Field(hint.Substring(0,page.Index))+page.Value:Field(hint))+"</color>";
            }
            output="<color=grey>"+Field(g[1].Value)+": </color>"+g[2].Value+g[3].Value+
                Field(g[4].Value)+g[5].Value+"</color>"+tail;
        }
        return output!=input;
    }
    bool TryComposed(string input,out string output) {
        output=input;
        string value;
        foreach(var key in prefixes) {
            if(!input.StartsWith(key,StringComparison.Ordinal)) continue;
            if(texts.TryGetValue(key,out value)) output=value+input.Substring(key.Length);
            break;
        }
        if(input.StartsWith("BEST CLIMB - ",StringComparison.Ordinal) && texts.TryGetValue(" METERS AT ",out value))
            output=output.Replace(" METERS AT ",value);
        const string beaten="<color=grey>Dev Time Beaten (";
        if(input.StartsWith("<color=yellow>New Best Time: ",StringComparison.Ordinal) && texts.TryGetValue(beaten,out value))
            output=output.Replace("\n"+beaten,"\n"+value);
        const string hint="\n<color=grey>Unlock Requirement: ";
        if(input.Contains(hint) && texts.TryGetValue(hint,out value)) output=output.Replace(hint,value);
        const string capacity="{0}\nCapacity: {1}x";
        int pos=input.IndexOf("\nCapacity: ",StringComparison.Ordinal);
        if(pos>0 && input.EndsWith("x",StringComparison.Ordinal) && texts.TryGetValue(capacity,out value)) {
            int n=pos+"\nCapacity: ".Length;
            if(n<input.Length-1) {
                string count=input.Substring(n,input.Length-n-1);
                if(Regex.IsMatch(count,@"^\d+$"))
                    output=value.Replace("{1}",count).Replace("{0}",input.Substring(0,pos));
            }
        }
        pos=input.IndexOf(" <color=grey>(",StringComparison.Ordinal);
        if(pos>0 && input.EndsWith(")",StringComparison.Ordinal) && texts.TryGetValue(input.Substring(0,pos),out value))
            output=value+input.Substring(pos);
        if(input.StartsWith("<size=1.0><color=",StringComparison.Ordinal)) {
            int end=input.LastIndexOf('>')+1;
            if(end<input.Length && texts.TryGetValue(input.Substring(end),out value)) output=input.Substring(0,end)+value;
        }
        return input!=output;
    }
    // Inventory glyphs have already been resolved by the game's input system.
    static readonly Regex handPrompt = new Regex(
        @"\A(<sprite [^>]+>) - LEFT HAND     :     RIGHT HAND - (<sprite [^>]+>)\z");
    bool TryHud(string input,out string output) {
        output=input;
        if(input.StartsWith("<sprite ",StringComparison.Ordinal)) {
            string template;
            var hands=handPrompt.Match(input);
            if(hands.Success && texts.TryGetValue("{Hand-Left} - LEFT HAND     :     RIGHT HAND - {Hand-Right}",out template)
                && template.Contains("{Hand-Left}") && template.Contains("{Hand-Right}"))
                output=template.Replace("{Hand-Left}",hands.Groups[1].Value).Replace("{Hand-Right}",hands.Groups[2].Value);
        }
        const string start="<size=40>", split="</size>\n<color=grey>";
        if(input.StartsWith(start,StringComparison.Ordinal)) {
            int i=input.IndexOf(split,StringComparison.Ordinal);
            if(i>start.Length) {
                string end=input.EndsWith("</color>",StringComparison.Ordinal) ? "</color>" : "";
                int offset=i+split.Length;
                output=start+Field(input.Substring(start.Length,i-start.Length))+split+
                    Field(input.Substring(offset,input.Length-offset-end.Length))+end;
            }
        }
        return output!=input;
    }
    static readonly Regex scoreCounter = new Regex(
        @"\A(DISTANCE|SPEED):( +)(\.{2,})(\d+(?:[.,]\d+)?(?:M|m/s))\z",
        RegexOptions.CultureInvariant, TimeSpan.FromMilliseconds(50));

    bool TryScoreCounter(string input,out string output) {
        output=input;
        if(!input.StartsWith("DISTANCE:",StringComparison.Ordinal) && !input.StartsWith("SPEED:",StringComparison.Ordinal)) return false;
        var match=scoreCounter.Match(input);
        if(!match.Success) return false;
        string label=match.Groups[1].Value;
        string key=label=="DISTANCE"?"DISTANCE: .............................":"SPEED: ..........................";
        if(!texts.TryGetValue(key,out var translated)) return false;
        translated=translated.TrimEnd('.',' ');
        int dots=Math.Max(2,match.Groups[3].Length-(translated.Length-label.Length-1));
        output=translated+match.Groups[2].Value+new string('.',dots)+match.Groups[4].Value;
        return output!=input;
    }

    public bool TryTranslate(string input,out string output) {
        output=input;
        if(string.IsNullOrEmpty(input)) return false;
        if(input=="Time" && texts.TryGetValue("Time: {0}",out var timeLabel)
            && timeLabel.EndsWith(": {0}",StringComparison.Ordinal)) {
            output=timeLabel.Substring(0,timeLabel.Length-5).TrimEnd();
            return output!=input;
        }
        if(input.Contains('\n') && (documentPages.TryGetValue(PageKey(input),out var pageText) || TryFlaggedPage(PageKey(input),out pageText))) {
            output=pageText;
            return output!=input;
        }
        const string backupPrefix="SAVES | <mspace=5>";
        const string emptyBackup="NO BACKUP DATA FOUND";
        if(input==backupPrefix+emptyBackup && texts.TryGetValue(emptyBackup,out var backup)) {
            output=Field("SAVES")+" | <mspace=5>"+backup;
            return true;
        }
        if(input.Length>1024) return false;
        if (TryScoreCounter(input,out output) || TryRule(input,out output) || TryPerkHover(input,out output) || TryPerk(input,out output) || TryHud(input,out output) || TryEquipment(input,out output) || TryComposed(input,out output)) return true;
        if(input.EndsWith(")",StringComparison.Ordinal)) {
            var page=Page.Match(input);
            if(page.Success && page.Index>0) {
                string key=input.Substring(0,page.Index), translated;
                if(texts.TryGetValue(key,out translated) || pageLabels.TryGetValue(key,out translated)) {
                    output=translated+page.Value;
                    return output!=input;
                }
            }
        }
        // Leaderboard details may include a date, a trailing newline, or only some fields.
        if (input.StartsWith("<color=red><size=24>Score: ",StringComparison.Ordinal) &&
            input.Contains("\n")) {
            var lines=input.Split('\n');
            bool changed=false;
            if(lines.Length>=4) {
                string summary=string.Join("\n",lines,0,4), translated;
                if(TryRule(summary,out translated)) {
                    output=translated+input.Substring(summary.Length);
                    if(lines.Length>4 && lines[4].StartsWith("Date: ",StringComparison.Ordinal)) {
                        string date;
                        if(TryRule(lines[4]+"\n",out date))
                            output=translated+"\n"+date.TrimEnd('\n')+input.Substring(summary.Length+1+lines[4].Length);
                    }
                    return true;
                }
            }
            for(int i=0;i<lines.Length;i++) {
                string line=lines[i], value;
                if(TryRule(line+"\n",out value) || TryRule(line,out value)) {
                    lines[i]=value.TrimEnd('\n');
                    changed=true;
                }
            }
            if(changed) { output=string.Join("\n",lines); return true; }
        }
        // UI_ProgressionPopup uppercases the title and combines both fields before setting TMP text.
        const string startTag="<size=20>", middle="</size>\n<color=grey>", endTag="</color>";
        if(input.StartsWith(startTag,StringComparison.Ordinal) && input.EndsWith(endTag,StringComparison.Ordinal)) {
            int split=input.IndexOf(middle,StringComparison.Ordinal);
            int offset=split+middle.Length;
            if(split<=startTag.Length || offset>input.Length-endTag.Length) return false;
            string title=input.Substring(startTag.Length,split-startTag.Length), label, detail;
            string hint=input.Substring(offset,input.Length-offset-endTag.Length);
            if(!texts.TryGetValue(title,out label)) {
                if(title=="REDACTED" && texts.TryGetValue("[REDACTED]",out label)) label=label.Trim('[',']');
                else if(cardTitles.TryGetValue(title,out label) && label!=null) label=label.ToUpperInvariant();
                else label=title;
            }
            if(!texts.TryGetValue(hint,out detail) && !TryRule(hint,out detail)) detail=hint;
            output=startTag+label+middle+detail+endTag;
            return output!=input;
        }
        return false;
    }
    bool TryRule(string input,out string output) {
        output=input;
        if(input.Length==0) return false;
        char first=input[0];
        if(char.IsDigit(first)||first=='-'||first=='+'||first=='−') first='\0';
        List<Rule> rules;
        if(!byFirst.TryGetValue(first,out rules))return false;
        foreach(var rule in rules) {
            if(!input.StartsWith(rule.prefix,StringComparison.Ordinal))continue;
            try {
                var match=rule.pattern.Match(input);
                if(!match.Success)continue;
                output=Slot.Replace(rule.target,m=>{
                    string id=m.Groups[1].Value;
                    string value=match.Groups["v"+id].Value;
                    return id.StartsWith("perkTime",StringComparison.Ordinal)
                        ? Regex.Replace(value,@" *Seconds?\z"," s",RegexOptions.IgnoreCase)
                        : value;
                });
                return true;
            } catch(RegexMatchTimeoutException){return false;}
        }
        return false;
    }
}

internal static class SubtitleTiming {
    static readonly string[] Break = {"<br>"};
    static readonly Regex Delay = new Regex(@"<delay\s*=\s*([+-]?(?:\d*\.\d+|\d+))>",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
    static readonly System.Globalization.CultureInfo Culture = System.Globalization.CultureInfo.InvariantCulture;

    internal static string MatchOriginal(string original,string translated) {
        var source=original.Split(Break,StringSplitOptions.None);
        var target=translated.Split(Break,StringSplitOptions.None);
        if(source.Length!=target.Length)return translated;

        for(int i=0;i<source.Length;i++) {
            if(source[i]==target[i])continue;
            var originalDelay=Delay.Match(source[i]);
            var translatedDelay=Delay.Match(target[i]);
            decimal delay=0;
            if(originalDelay.Success && !decimal.TryParse(originalDelay.Groups[1].Value,
                System.Globalization.NumberStyles.AllowLeadingSign | System.Globalization.NumberStyles.AllowDecimalPoint,
                Culture,out delay))return translated;
            int originalLength=source[i].Length-originalDelay.Length;
            int translatedLength=target[i].Length-translatedDelay.Length;
            if(translatedDelay.Success)
                target[i]=target[i].Remove(translatedDelay.Index,translatedDelay.Length);
            decimal compensation=delay+(originalLength-translatedLength)/10m;
            if(compensation!=0)
                target[i]="<delay="+compensation.ToString("0.################",Culture)+">"+target[i];
        }
        return string.Join(Break[0],target);
    }
}
