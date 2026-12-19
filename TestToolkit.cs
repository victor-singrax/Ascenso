#if ASCENSO_TEST
using System;
using System.Linq;
using System.IO;
using Newtonsoft.Json;
using System.Collections.Generic;
using HarmonyLib;
using UnityEngine;
using UnityEngine.EventSystems;
using TMPro;

// Only compiled into the local test DLL. No serialized game assets or save flags are edited.
public partial class Ascenso {
    static Ascenso tools;
    static readonly string[] tabs={"Perks","Items","Levels","Player","Menus","Text","Audio","Notes"};
    bool toolkitOnly;
    bool? localLanguage;
    AudioSource testAudio;
    bool subtitlesOnly;
    readonly Dictionary<string,string> announcementText=new Dictionary<string,string>(StringComparer.Ordinal);
    readonly Dictionary<string,string> recordingText=new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
    Dictionary<string,string> transcriptText;
    string readingTranscript;
    Vector2 transcriptScroll;

    sealed class AudioTextGroup {
        public string id;
        public Dictionary<string,string> lines;
    }

    void LoadAudioText() {
        if(announcementText.Count==0) {
            foreach(var asset in Resources.LoadAll<TextAsset>("Localization/en")) {
                var group=JsonConvert.DeserializeObject<AudioTextGroup>(asset.text);
                if(group?.lines==null)continue;
                if(group.id=="announcements") {
                    foreach(var line in group.lines)
                        if(!string.IsNullOrWhiteSpace(line.Value))announcementText[line.Key]=line.Value;
                } else if(group.id=="recordings") {
                    foreach(var line in group.lines) {
                        if(string.IsNullOrWhiteSpace(line.Value))continue;
                        if(line.Key=="dahl-01")recordingText["dahl_sb17_warning"]=line.Value;
                        const string radio="dahl-radio-";
                        if(line.Key.StartsWith(radio,StringComparison.Ordinal) &&
                            int.TryParse(line.Key.Substring(radio.Length),out int number))
                            recordingText["Dahl_recording_"+number]=line.Value;
                    }
                }
            }
        }
        string path=Path.Combine(directory,"audio-links.json");
        transcriptText=File.Exists(path)? JsonConvert.DeserializeObject<Dictionary<string,string>>(File.ReadAllText(path)) : null;
    }

    string AudioBadge(string name) {
        if(announcementText.ContainsKey(name))return "Subtitle";
        if(recordingText.ContainsKey(name))return "Timed recording";
        if(transcriptText!=null && transcriptText.ContainsKey(name))return "Transcript";
        return "No subtitle linked";
    }

    void PlayTestAudio(AudioClip clip) {
        if(!CanTest() || !clip)return;
        string name=clip.name;
        readingTranscript=null;
        if(testAudio)testAudio.Stop();
        bool announcement=announcementText.TryGetValue(name,out string subtitle);
        if(announcement && AnnouncementController.instance &&
            FindObjectsOfType<AnnouncementSource>().Length>0) {
            AnnouncementController.instance.StartAnnouncement(clip,null,true);
        } else {
            if(!testAudio)testAudio=gameObject.AddComponent<AudioSource>();
            if(toolkitOnly)testAudio.clip=clip;
            else Voices.Assign(testAudio,clip);
            testAudio.Play();
            if(announcement || recordingText.TryGetValue(name,out subtitle)) {
                CL_UIManager.ShowSubtitle(subtitle,"");
            } else if(transcriptText!=null && transcriptText.TryGetValue(name,out string source)) {
                string text=!toolkitOnly && translations.TryGetValue(source,out string translated)?translated:source;
                text=System.Text.RegularExpressions.Regex.Replace(text,@"(?mi)^\s*AudioClip:[^<\r\n]*","");
                text=text.Replace("</page>","\n\n").Replace("<br>","\n");
                readingTranscript=System.Text.RegularExpressions.Regex.Replace(text,"<[^>]*>","").Trim();
                transcriptScroll=Vector2.zero;
            }
        }
        Note("Playing "+name);
    }
    readonly List<AudioClip> audioRows=new List<AudioClip>();
    bool panel, cursorBefore, readyTools;
    EventSystem suspended;
    int tab, first;
    Vector2 scroll;
    string query="", notice="Open the perk terminal and press F6 to start.";
    float toast;
    App_PerkPage terminal;
    readonly List<Perk> catalog=new List<Perk>();
    readonly List<App_PerkPage_Card> samples=new List<App_PerkPage_Card>();
    readonly Dictionary<GameObject,bool> visibility=new Dictionary<GameObject,bool>();
    readonly List<string> rows=new List<string>();
    readonly List<UI_MenuButton> menus=new List<UI_MenuButton>();
    readonly System.Random random=new System.Random();
    bool oldBuy, oldRefresh, shuffled;
    string oldCost, oldRemaining;
    void StartToolkit(Harmony h) {
        tools=this;
        foreach(string method in new[]{"PurchaseSelected","SubmitCard","SelectCard","PurchaseRefresh","GenerateCards"})
            h.Patch(AccessTools.Method(typeof(App_PerkPage),method),
                prefix:new HarmonyMethod(typeof(Ascenso),"Preview"+method));
        readyTools=true;
        h.Patch(AccessTools.Method(typeof(DEN_DeathFloor),"Update"),
            prefix:new HarmonyMethod(typeof(Ascenso),"PauseRise"),
            finalizer:new HarmonyMethod(typeof(Ascenso),"RestoreRise"));
        massReady=true;
        h.Patch(AccessTools.Method(typeof(OS_Manager),"Update"),
            prefix:new HarmonyMethod(typeof(Ascenso),"WhileToolkitClosed"));
        foreach(string method in new[]{"BuyCard","CanAfford","CheckCost","UpdateCard"})
            h.Patch(AccessTools.Method(typeof(App_PerkPage_Card),method),
                prefix:new HarmonyMethod(typeof(Ascenso),"FreePerkPrice"),
                finalizer:new HarmonyMethod(typeof(Ascenso),"RestorePerkPrice"));
    }
    bool massReady;
    bool freePerks;
    bool givePerk;
    ENT_Player freePerksOwner;
    CursorLockMode previousCursorLock;
    bool previousCursorVisibility;

    static bool WhileToolkitClosed() {
        return !tools || !tools.panel;
    }

    static void FreePerkPrice(Perk ___perk, out int? __state) {
        __state=null;
        if(!tools || !tools.freePerks || !tools.freePerksOwner ||
            tools.freePerksOwner!=ENT_Player.GetPlayer() || !CommandConsole.cheatsEnabled || !___perk)return;
        __state=___perk.cost;
        ___perk.cost=0;
    }

    static void RestorePerkPrice(Perk ___perk,int? __state) {
        if(__state.HasValue && ___perk)___perk.cost=__state.Value;
    }

    void ToggleFreePerks() {
        if(!CanTest() || !CommandConsole.cheatsEnabled) {
            Note("Enable game cheats for this solo run first.");
            return;
        }
        freePerks=!freePerks;
        freePerksOwner=freePerks?ENT_Player.GetPlayer():null;
        foreach(var card in FindObjectsOfType<App_PerkPage_Card>()) {
            AccessTools.Method(typeof(App_PerkPage_Card),"CheckCost").Invoke(card,null);
            card.UpdateCard();
        }
        Note(freePerks?"Free perks enabled for this run.":"Normal perk prices restored.");
    }
    ENT_Player pauseOwner;
    static readonly System.Reflection.FieldInfo staminaFlag=AccessTools.Field(typeof(ENT_Player),"infiniteStamina");
    static readonly System.Reflection.FieldInfo climbFlag=AccessTools.Field(typeof(ENT_Player),"forceGrabAnywhere");

    // Only suppress the normal rise for this Update. Keep the damage check and saved settings intact.
    static void PauseRise(ref float ___speedMult, out float? __state) {
        __state=null;
        if(!tools || !tools.pauseOwner || !CommandConsole.cheatsEnabled ||
            tools.pauseOwner!=ENT_Player.GetPlayer())return;
        __state=___speedMult;
        ___speedMult=0f;
    }
    static void RestoreRise(ref float ___speedMult, float? __state) {
        if(__state.HasValue)___speedMult=__state.Value;
    }
    void ToggleRise() {
        if(pauseOwner) { pauseOwner=null; Note("Automatic rise resumed."); return; }
        if(!massReady) { Note("Mass control unavailable."); return; }
        if(!CanTest())return;
        if(!CommandConsole.cheatsEnabled) { Note("Enable game cheats first.");return; }
        pauseOwner=ENT_Player.GetPlayer();
        Note("Automatic rise paused. Contact can still kill you.");
    }
    string ToggleState(string id) {
        if(id.StartsWith("teleport",StringComparison.Ordinal))return null;
        var player=CL_GameManager.gMan ? ENT_Player.GetPlayer() : null;
        if(!player)return "N/A";
        bool on;
        switch(id) {
            case "freePerks": on=freePerks && freePerksOwner==player && CommandConsole.cheatsEnabled;break;
            case "pauseRise":
                if(!massReady)return "N/A";
                on=pauseOwner==player && CommandConsole.cheatsEnabled;break;
            case "godmode": on=player.GetGodMode();break;
            case "flight": on=player.GetFlyMode();break;
            case "noclip": on=player.noclip;break;
            case "infiniteStamina":
                if(staminaFlag==null)return "N/A";
                on=(bool)staminaFlag.GetValue(player);break;
            case "climbanywhere":
                if(climbFlag==null)return "N/A";
                on=(bool)climbFlag.GetValue(player);break;
            default:return null;
        }
        return on?"ON":"OFF";
    }
    static bool PreviewPurchaseSelected(App_PerkPage __instance) {
        return !tools || !tools.terminal || tools.terminal!=__instance;
    }
    static bool PreviewSelectCard(App_PerkPage __instance) { return PreviewPurchaseSelected(__instance); }
    static bool PreviewSubmitCard(App_PerkPage __instance) { return PreviewPurchaseSelected(__instance); }
    static bool PreviewPurchaseRefresh(App_PerkPage __instance) {
        if(PreviewPurchaseSelected(__instance))return true;
        try { tools.Roll(); } catch(Exception e) { tools.ToolError(e); }
        return false;
    }
    static void PreviewGenerateCards(App_PerkPage __instance) {
        if(!PreviewPurchaseSelected(__instance)) tools.EndCards();
    }
    void Note(string value) { notice=value; toast=Time.unscaledTime+4; }
    void ToolError(Exception e) {
        Logger.LogWarning("Testing Toolkit: "+e);
        EndCards();
        Note(e.GetBaseException().Message);
    }
    void Visible(GameObject obj,bool value) {
        if(!obj)return;
        if(!visibility.ContainsKey(obj))visibility[obj]=obj.activeSelf;
        obj.SetActive(value);
    }
    void EndCards() {
        var page=terminal; terminal=null;
        foreach(var card in samples) if(card) {
            card.gameObject.SetActive(false);
            Destroy(card.gameObject);
        }
        samples.Clear();
        foreach(var pair in visibility) if(pair.Key)pair.Key.SetActive(pair.Value);
        visibility.Clear();
        if(!page)return;
        if(page.purchaseButton)page.purchaseButton.interactable=oldBuy;
        if(page.rerollButton)page.rerollButton.interactable=oldRefresh;
        if(page.rerollCostText)page.rerollCostText.text=oldCost;
        if(page.rerollRemainingText)page.rerollRemainingText.text=oldRemaining;
        Note("Original offers restored.");
    }
    bool CanTest() {
        if(!CL_GameManager.gMan || !ENT_Player.GetPlayer()) { Note("Start a solo run first."); return false; }
        var mode=CL_GameManager.GetBaseGamemode();
        if(mode && mode.IsCompetitive()) { Note("Use a non-competitive run."); return false; }
        return true;
    }
    void Catalog() {
        catalog.Clear();
        var db=CL_AssetManager.GetFullCombinedAssetDatabase();
        if(db!=null)catalog.AddRange(db.perkAssets.Where(x=>x).Distinct().OrderBy(x=>x.id,StringComparer.Ordinal));
    }
    bool BeginCards() {
        if(terminal)return true;
        if(!readyTools) { Note("Card preview unavailable. Check the BepInEx log."); return false; }
        if(!CanTest())return false;
        var page=FindObjectsOfType<App_PerkPage>().FirstOrDefault(x=>x.isActiveAndEnabled && x.cardParent &&
            x.cardParent.gameObject.activeInHierarchy && x.GetComponent<OS_Window>() &&
            Traverse.Create(x).Field("os").GetValue<OS_Manager>()==OS_Manager.activeComputer && OS_Manager.activeComputer && x.cardAsset && x.cardParent.GetComponentInChildren<App_PerkPage_Card>());
        if(!page){Note("Open an unspent perk shop on the computer first.");return false;}
        Catalog();
        if(catalog.Count==0){Note("No perks loaded.");return false;}
        var originals=page.cardParent.GetComponentsInChildren<App_PerkPage_Card>();
        oldBuy=page.purchaseButton && page.purchaseButton.interactable;
        oldRefresh=page.rerollButton && page.rerollButton.interactable;
        oldCost=page.rerollCostText?page.rerollCostText.text:"";
        oldRemaining=page.rerollRemainingText?page.rerollRemainingText.text:"";
        terminal=page;
        foreach(var card in originals) Visible(card.gameObject,false);
        Visible(page.rerollRoot,true);
        if(page.rerollButton) Visible(page.rerollButton.gameObject,true);
        for(int i=0;i<originals.Length;i++) {
            var clone=Instantiate(page.cardAsset,page.cardParent.position,Quaternion.identity,page.cardParent);
            samples.Add(clone);
        }
        return true;
    }
    void ShowCards(int index,bool shuffle=false) {
        if(!BeginCards())return;
        shuffled=shuffle;
        first=PreviewIndex(index,catalog.Count);
        var choices=shuffle?catalog.OrderBy(x=>random.Next()).ToList():catalog;
        for(int i=0;i<samples.Count;i++) {
            var card=samples[i];
            int n=shuffle?i:first+i;
            var tip=card.GetComponent<OS_Tooltip>();
            bool hovered=tip && Traverse.Create(tip).Field("isShowing").GetValue<bool>();
            if(hovered)tip.OnPointerExit(null);
            card.gameObject.SetActive(n<choices.Count);
            if(n>=choices.Count)continue;
            try {
                card.Initialize(terminal,choices[n]);
                if(tip) {
                    tip.enabled=true;
                    if(hovered)tip.OnPointerEnter(null);
                }
            } catch(Exception e) {
                Logger.LogWarning("Preview "+choices[n].id+": "+e.Message);
                card.gameObject.SetActive(false);
            }
        }
        Note(shuffle?"Free reroll":catalog[first].id);
    }
    internal static int PreviewIndex(int index,int count) {
        return (index%count+count)%count;
    }
    void Roll() { ShowCards(first,true); }
    void TogglePanel() {
        panel=!panel;
        if(panel) {
            previousCursorLock=Cursor.lockState;
            previousCursorVisibility=Cursor.visible;
            Cursor.lockState=CursorLockMode.None;
            Cursor.visible=true;
            cursorBefore=CL_GameManager.showCursor;
            CL_GameManager.showCursor=true;
            suspended=EventSystem.current;
            if(suspended)suspended.enabled=false;
            RefreshList();
        } else {
            if(suspended)suspended.enabled=true;
            suspended=null;
            CL_GameManager.showCursor=cursorBefore;
            Cursor.lockState=previousCursorLock;
            Cursor.visible=previousCursorVisibility;
        }
    }
    void StopToolkit() {
        if(panel)TogglePanel();
        EndCards();
        tools=null;
    }
    void FlipLanguage() {
        localLanguage=!originalPreview;
        LoadTranslations();
        ApplyScene();
        Note(originalPreview?"Original English":"Translation");
    }
    void LateUpdate() {
        if(!panel)return;
        Cursor.lockState=CursorLockMode.None;
        Cursor.visible=true;
    }

    void ToolkitUpdate() {
        if(freePerks && (!freePerksOwner || freePerksOwner!=ENT_Player.GetPlayer()
            || !CommandConsole.cheatsEnabled)) {
            freePerks=false;
            freePerksOwner=null;
        }
        if(pauseOwner && (!CommandConsole.cheatsEnabled || pauseOwner!=ENT_Player.GetPlayer()
            || !CL_GameManager.gMan || (CL_GameManager.GetBaseGamemode() && CL_GameManager.GetBaseGamemode().IsCompetitive())))
            pauseOwner=null;
        if(CommandConsole.IsConsoleVisible())return;
        if(Input.GetKeyDown(KeyCode.F8))TogglePanel();
        if(!toolkitOnly && Input.GetKeyDown(KeyCode.F9))FlipLanguage();
        if(!toolkitOnly && Input.GetKeyDown(KeyCode.F6)) {
            if(terminal)EndCards(); else ShowCards(0);
        }
        if(terminal==null && samples.Count!=0)EndCards();
        if(!terminal)return;
        if(!OS_Manager.activeComputer || !terminal.isActiveAndEnabled || !terminal.cardParent || !terminal.cardParent.gameObject.activeInHierarchy) {
            EndCards(); return;
        }
        if(Input.GetKeyDown(KeyCode.PageDown))ShowCards(first+1);
        if(Input.GetKeyDown(KeyCode.PageUp))ShowCards(first-1);
        if(Input.GetKeyDown(KeyCode.F7))Roll();
        if(terminal.purchaseButton)terminal.purchaseButton.interactable=false;
        if(terminal.rerollButton)terminal.rerollButton.interactable=true;
        if(terminal.rerollCostText && terminal.rerollCostText.text!="0")terminal.rerollCostText.text="0";
        if(terminal.rerollRemainingText && terminal.rerollRemainingText.text!="∞")terminal.rerollRemainingText.text="∞";
    }
    readonly List<string> ids=new List<string>();
    readonly List<int> filtered=new List<int>();
    string confirmLevel;
    void AddRow(string label,string id="") { rows.Add(label); ids.Add(id); }
    void FilterList() {
        scroll=Vector2.zero;
        filtered.Clear();
        for(int i=0;i<rows.Count;i++)
            if(rows[i].IndexOf(query,StringComparison.OrdinalIgnoreCase)>=0 &&
                (tab!=6 || !subtitlesOnly || announcementText.ContainsKey(ids[i]) || recordingText.ContainsKey(ids[i])))
                filtered.Add(i);
    }
    readonly List<string> paperNotes=new List<string>();

    void SpawnPaperNote(int row) {
        if(!CanTest() || !CommandConsole.cheatsEnabled) {
            Note("Enable game cheats for this solo run first.");
            return;
        }
        var prefab=CL_AssetManager.GetFullCombinedAssetDatabase().itemPrefabs
            .FirstOrDefault(candidate=>candidate && candidate.name=="Item_Note_01");
        var itemObject=prefab?prefab.GetComponent<Item_Object>():null;
        var template=itemObject?Traverse.Create(itemObject).Field("itemData").GetValue<Item>():null;
        if(template==null) { Note("Paper note template unavailable.");return; }
        var player=ENT_Player.GetPlayer();
        var item=template.GetClone(null,false);
        item.SetFirstDataStringsofType("text",paperNotes[row]);
        if(panel)TogglePanel();
        ENT_Player.GetInventory().AddItemToInventoryScreen(player.transform.position,item,true,false,true);
        Note("Paper note added. Pick it up and read it to check the text.");
    }

    void RefreshList() {
        rows.Clear(); menus.Clear(); ids.Clear(); confirmLevel=null;
        if(tab<3 && CL_AssetManager.instance==null) { FilterList(); return; }
        if(tab==0) {
            if(!terminal)Catalog();
            foreach(var perk in catalog) AddRow((rows.Count+1)+"   "+perk.title+"   ·   "+perk.id);
        } else if(tab==1) {
            foreach(var id in CL_AssetManager.GetFullCombinedAssetDatabase().itemPrefabs
                .Where(x=>x).Select(x=>x.name).Distinct().OrderBy(x=>x)) AddRow(id,id);
        } else if(tab==2) {
            foreach(var level in CL_AssetManager.GetFullCombinedAssetDatabase().levelAssets.OrderBy(x=>x.id)) {
                if(string.IsNullOrEmpty(level.id))continue;
                AddRow((level.region?level.region.name+"   /   ":"")+level.id,level.id);
            }
        } else if(tab==3) {
            AddRow("Pause Mass rise","pauseRise");
            AddRow("Free perks","freePerks");
            AddRow("Invincibility","godmode");
            AddRow("Flight","flight");
            AddRow("Noclip","noclip");
            AddRow("Infinite stamina","infiniteStamina");
            AddRow("Climb anywhere","climbanywhere");
            AddRow("Next level","teleportplayertonextlevel");
            AddRow("Previous level","teleportPrevious");
        } else if(tab==4) {
            foreach(var menu in FindObjectsOfType<UI_MenuButton>(true)) {
                if(!menu.screen || !Traverse.Create(menu).Field("parentMenu").GetValue<UI_Menu>())continue;
                menus.Add(menu);
                AddRow(menu.screen.name+"   ·   "+menu.name);
            }
        } else if(tab==6) {
            LoadAudioText();
            audioRows.Clear();
            audioRows.AddRange(Resources.FindObjectsOfTypeAll<AudioClip>()
                .Concat(Resources.LoadAll<AudioClip>("Audio"))
                .Where(clip=>clip).GroupBy(clip=>clip.name).Select(group=>group.First())
                .OrderBy(clip=>clip.name,StringComparer.OrdinalIgnoreCase));
            foreach(var clip in audioRows)AddRow(AudioBadge(clip.name)+"   ·   "+clip.name,clip.name);
        } else if(tab==7) {
            LoadAudioText();
            paperNotes.Clear();
            if(transcriptText!=null) {
                paperNotes.AddRange(transcriptText.Where(pair=>pair.Key.StartsWith("note/",StringComparison.Ordinal))
                    .Select(pair=>pair.Value).Distinct());
                foreach(var source in paperNotes) {
                    string label=!toolkitOnly && translations.TryGetValue(source,out string translated)?translated:source;
                    AddRow((rows.Count+1)+"   ·   "+System.Text.RegularExpressions.Regex.Replace(label,@"\s+"," ").Trim());
                }
            }
        } else {
            var seen=new HashSet<string>();
            foreach(var text in FindObjectsOfType<TMP_Text>()) if(text.enabled)CheckText(text,text.text,seen);
            foreach(var text in FindObjectsOfType<UnityEngine.UI.Text>()) if(text.enabled)CheckText(text,text.text,seen);
        }
        FilterList();
    }
    void CheckText(Component component,string value,HashSet<string> seen) {
        Display record;
        if(string.IsNullOrWhiteSpace(value) || (originals.TryGetValue(component,out record) && record.rendered==value)
            || localized.Contains(value) || !seen.Add(value))return;
        string plain=System.Text.RegularExpressions.Regex.Replace(value,"<[^>]*>","").Trim();
        if(plain.Count(Char.IsLetter)>=2)AddRow(plain.Replace('\n',' ')+"   ·   "+component.name,value);
    }
    void RunCommand(string command) {
        if(!CanTest() || !CommandConsole.instance)return;
        if(!CommandConsole.cheatsEnabled && command!="cheats true") {Note("Enable cheats for this run first.");return;}
        if(terminal)EndCards();
        if(command=="teleportPrevious") {
            var branch=WorldLoader.instance ? WorldLoader.instance.GetCurrentBranch() : null;
            var levels=branch?.levelTracker;
            int index=levels==null || branch.currentLevel==null ? -1 : levels.IndexOf(branch.currentLevel);
            var previous=index>0 ? levels[index-1]?.GetLevel() : null;
            var player=ENT_Player.GetPlayer();
            if(!previous || !player) { Note("No previous level loaded.");return; }
            var spawn=previous.GetSpawnPosition();
            if(!(spawn.y<player.transform.position.y)) { Note("Previous spawn is not below you.");return; }
            player.Teleport(spawn);
            var mass=DEN_DeathFloor.instance;
            if(mass && mass.transform.position.y>spawn.y)mass.Teleport(spawn-UnityEngine.Vector3.up*20f);
            Note("Teleported to previous level.");
            return;
        }
        CommandConsole.instance.ExecuteCommand(command,false);
        Note("Console > "+command);
    }
    void ChooseRow(int i) {
        if(tab==0) {
            if(givePerk) {
                if(!CanTest() || !CommandConsole.cheatsEnabled) {
                    Note("Enable game cheats for this solo run first.");
                    return;
                }
                var perk=catalog[i];
                if(ENT_Player.GetPlayer().AddPerk(perk,1,false,null))
                    Note("Granted "+perk.title);
                else Note("Game did not grant "+perk.title);
            } else {
                ShowCards(i);
                if(terminal)TogglePanel();
            }
        } else if(tab==4) {
            var button=menus[i];
            if(!button || !button.screen) {RefreshList();return;}
            TogglePanel();
            button.OpenScreen();
        } else if(tab==6) {
            PlayTestAudio(audioRows[i]);
        } else if(tab==7) {
            SpawnPaperNote(i);
        } else if(tab==5) {
            GUIUtility.systemCopyBuffer=ids[i];
            Note("Copied original text.");
        } else if(tab==3 && ids[i]=="pauseRise")ToggleRise();
        else if(tab==3 && ids[i]=="freePerks")ToggleFreePerks();
        else if(tab==3)RunCommand(ids[i]);
        else {
            string id=ids[i];
            if(!System.Text.RegularExpressions.Regex.IsMatch(id,@"\A[\w .()\-]+\z")) { Note("Unsupported console ID.");return; }
            if(tab==2 && confirmLevel!=id) { confirmLevel=id;Note("Click again to replace the run's levels: "+id);return; }
            confirmLevel=null;
            if(id.Contains(" "))id="\""+id+"\"";
            RunCommand((tab==1?"spawnitem ":"loadlevels ")+id);
        }
    }
    void OnGUI() {
        if(!panel && !terminal && Time.unscaledTime>=toast)return;
        var matrix=GUI.matrix;
        int depth=GUI.depth;
        try {
            GUI.depth=-10000;
            float scale=Mathf.Min(Screen.width/580f,Screen.height/660f,Mathf.Clamp(Screen.height/850f,0.6f,2f));
            GUI.matrix=Matrix4x4.Scale(new Vector3(scale,scale,1));
            if(!panel) {
                if(terminal) GUI.Box(new Rect(12,12,530,32),"ASCENSO   •   "+(shuffled?"Random":(first+1)+" / "+catalog.Count)+"    PgUp / PgDn    F7  Reroll    F6  Exit    F9  Language");
                if(Time.unscaledTime<toast)GUI.Box(new Rect(12,48,530,32),notice);
                return;
            }
            DrawTools();
        } catch(ExitGUIException) {throw;}
        catch(Exception e) { if(panel)TogglePanel(); ToolError(e); }
        finally { GUI.matrix=matrix; GUI.depth=depth; }
    }
    void DrawTools() {
        GUI.Box(new Rect(12,12,552,626),"");
        GUI.Box(new Rect(12,12,552,626),"");
        GUI.Label(new Rect(30,23,290,28),"<b>ASCENSO    /    TESTING TOOLKIT</b>");
        if(!toolkitOnly && GUI.Button(new Rect(314,20,144,28),originalPreview?"F9   Original EN":"F9   Translation"))FlipLanguage();
        if(GUI.Button(new Rect(464,20,84,28),"F8   Close")) {TogglePanel();return;}
        int next=GUI.Toolbar(new Rect(28,59,520,30),tab,tabs);
        if(next!=tab){tab=next;query="";readingTranscript=null;GUI.FocusControl(null);RefreshList();}
        string text=GUI.TextField(new Rect(28,101,336,28),query,100);
        if(query!=text){query=text;confirmLevel=null;FilterList();}
        GUI.Label(new Rect(374,104,68,26),filtered.Count+" hits");
        if(GUI.Button(new Rect(446,101,102,28),"Refresh"))RefreshList();
        if(tab==0) {
            if(GUI.Button(new Rect(28,141,145,31),terminal?"F6   Restore offers":"F6   Preview")) {
                if(terminal)EndCards();else ShowCards(0);
            }
            if(GUI.Button(new Rect(178,141,112,31),"PgUp   Back"))ShowCards(first-1);
            if(GUI.Button(new Rect(295,141,112,31),"PgDn   Next"))ShowCards(first+1);
            if(GUI.Button(new Rect(412,141,136,31),"F7   Free reroll"))Roll();
            givePerk=GUI.Toggle(new Rect(28,176,150,25),givePerk,"Give perk to player");
            if(givePerk && !CommandConsole.cheatsEnabled &&
                GUI.Button(new Rect(190,176,358,25),"Enable cheats for this solo run"))RunCommand("cheats true");
            else GUI.Label(new Rect(190,178,358,24),givePerk?"Click a perk to grant it now.":"Click a perk to preview it in the shop.");
        } else if(tab<=3 || tab==7) {
            if(!CommandConsole.cheatsEnabled) {
                if(GUI.Button(new Rect(28,141,520,30),"Enable game cheats for this run • affects stats and achievements"))RunCommand("cheats true");
            } else GUI.Label(new Rect(28,142,520,26),"CHEATS ON    •    Only use in a separate solo test run.");
            GUI.Label(new Rect(28,174,520,26),tab==7?"Choose a text to create a readable paper note.":tab==1?"Choose an item to add it to your inventory.":tab==2?"Click a level twice to load it. This changes your run.":"Select a command to run it.");
        } else if(tab==6) {
            bool only=GUI.Toggle(new Rect(28,138,190,27),subtitlesOnly,"Subtitles only");
            if(only!=subtitlesOnly) {subtitlesOnly=only; readingTranscript=null; FilterList();}
            if(testAudio && testAudio.isPlaying && GUI.Button(new Rect(446,138,102,27),"Stop audio"))testAudio.Stop();
            if(readingTranscript!=null) {
                if(GUI.Button(new Rect(28,170,150,29),"Back to clips")) {readingTranscript=null;return;}
                GUILayout.BeginArea(new Rect(28,204,520,368));
                transcriptScroll=GUILayout.BeginScrollView(transcriptScroll);
                GUILayout.TextArea(readingTranscript,new GUIStyle(GUI.skin.textArea) {wordWrap=true});
                GUILayout.EndScrollView();
                GUILayout.EndArea();
                return;
            }
            GUI.Label(new Rect(28,166,516,32),"Subtitle and timed recording play on screen. Transcript opens here.");
        }
        else GUI.Label(new Rect(28,140,516,56),tab==4?"Open an initialized menu in this scene. Use Refresh after changing scenes.":"Possible untranslated labels on screen. Click to copy the raw text. Names and UI symbols may also appear.");
        scroll=GUI.BeginScrollView(new Rect(28,204,520,368),scroll,new Rect(0,0,494,Math.Max(368,filtered.Count*34)));
        int start=(int)scroll.y/34, pick=-1;
        for(int j=start;j<Math.Min(filtered.Count,start+13);j++) {
            int i=filtered[j];
            string name=rows[i].Replace('\n',' ');
            if(name.Length>68)name=name.Substring(0,66)+"…";
            string state=tab==3?ToggleState(ids[i]):null;
            if(state==null) {
                if(GUI.Button(new Rect(0,j*34,493,31),name))pick=i;
            } else {
                bool enabled=GUI.enabled;
                GUI.enabled=enabled && state!="N/A";
                if(GUI.Button(new Rect(0,j*34,405,31),name))pick=i;
                Color previous=GUI.backgroundColor;
                GUI.backgroundColor=state=="ON"?new Color(0.22f,1f,0.56f):Color.gray;
                if(GUI.Button(new Rect(410,j*34,83,31),state))pick=i;
                GUI.backgroundColor=previous;
                GUI.enabled=enabled;
            }
        }
        GUI.EndScrollView();
        GUI.Label(new Rect(28,580,516,50),notice);
        if(pick>=0)ChooseRow(pick);
    }
}
#endif
