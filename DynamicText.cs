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
    const string Clock = @"(?:D:\d+ )?H:\d+ M:\d+ S:\d+(?:[.,]\d+)?";
    public DynamicText(Dictionary<string,string> entries) {
        foreach(var entry in entries) {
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
