using System;
using System.Collections.Generic;
using System.Text.RegularExpressions;

// Only literal, anchored templates with numeric slots. No game state is modified.
public sealed class DynamicText {
    sealed class Rule {
        public string prefix, target;
        public Regex pattern;
    }
    readonly Dictionary<char,List<Rule>> byFirst = new Dictionary<char,List<Rule>>();
    static readonly Regex Slot = new Regex(@"\{([0-9]+|runRoaches)\}");
    const string Number = @"[-+−]?\d+(?:[.,:’'\u00a0\u202f ]\d+)*";
    const string Clock = @"(?:(?:D:\d+ )?H:\d+ )?M:\d+ S:\d+(?:[.,]\d+)?";
    static readonly Regex Page = new Regex(@" \([0-9]+/[0-9]+\)\z");
    readonly Dictionary<string,string> pageLabels = new Dictionary<string,string>();
    readonly Dictionary<string,string> texts;
    public DynamicText(Dictionary<string,string> entries) {
        texts=entries;
        foreach(var entry in entries) {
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
                string token=entry.Key.StartsWith("Date: ",StringComparison.Ordinal)?@"\d[\d./: -]{0,48}(?: AM| PM)?":Clock+"|"+Number;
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
    public bool TryTranslate(string input,out string output) {
        output=input;
        if(string.IsNullOrEmpty(input)||input.Length>1024) return false;
        if (TryRule(input,out output)) return true;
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
        const string locked="<size=20>REDACTED</size>\n<color=grey>";
        if(input.StartsWith(locked,StringComparison.Ordinal) && input.EndsWith("</color>",StringComparison.Ordinal)
            && input.Length>=locked.Length+8) {
            string hint=input.Substring(locked.Length,input.Length-locked.Length-8), label, detail;
            if(!texts.TryGetValue("REDACTED",out label)) {
                if(texts.TryGetValue("[REDACTED]",out label)) label=label.Trim('[',']');
                else label="REDACTED";
            }
            if(!texts.TryGetValue(hint,out detail) && !TryRule(hint,out detail)) detail=hint;
            output="<size=20>"+label+"</size>\n<color=grey>"+detail+"</color>";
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
                output=Slot.Replace(rule.target,m=>match.Groups["v"+m.Groups[1].Value].Value);
                return true;
            } catch(RegexMatchTimeoutException){return false;}
        }
        return false;
    }
}
