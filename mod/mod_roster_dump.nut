// mod_roster_dump.nut (v1.1.0 - Modern Hooks 0.7.0+)
// Dumps your full company roster to Documents\Battle Brothers\log.html on every save (F5 / manual / autosave).
// v1.0.1: Iterates skillsObj.m.Skills directly so hidden perks (Fast Adaptation, Quick Hands, Bags & Belts,
// Pathfinder, Underdog, etc.) are ALWAYS exported, and checks Perk type before Trait type.
// v1.1.0: Exports each brother's active paper-doll bust sprite layers (column 16: Sprites) so the
// Battle Brothers Build Advisor can render 1:1 in-game portraits with a live Helmet ON/OFF toggle.
// v1.1.1: Removes Squirrel `in` checks on Sqrat-bound C++ entity/sprite objects (which returned false
// and caused `Sprites = None` in v1.1.0); calls methods/properties directly inside try/catch.
// v1.1.2: Exports mercenary company name (`Company: ...`) and campaign origin (`Origin: ...`)
// via `::World.Assets.getName()` / `::World.Assets.getOrigin().getName()` (Sqrat-safe try/catch).

local mod = ::Hooks.register("mod_roster_dump", "1.1.2", "Roster Log Exporter");

::RosterDump_Join <- function(_arr, _sep)
{
    local res = "";
    for (local i = 0; i < _arr.len(); i++)
    {
        if (i > 0) res += _sep;
        res += _arr[i];
    }
    return res;
};

::RosterDump_HasValue <- function(_arr, _val)
{
    for (local i = 0; i < _arr.len(); i++)
    {
        if (_arr[i] == _val) return true;
    }
    return false;
};

::RosterDump_SpriteSlots <- [
    "socket",
    "body",
    "tattoo_body",
    "injury_body",
    "armor",
    "armor_upgrade_back",
    "surcoat",
    "armor_upgrade_front",
    "head",
    "tattoo_head",
    "injury",
    "permanent_injury_1",
    "permanent_injury_2",
    "permanent_injury_3",
    "permanent_injury_4",
    "permanent_injury",
    "beard",
    "hair",
    "helmet",
    "helmet_damage",
    "beard_top"
];

::RosterDump_SpriteDiagLogged <- false;

::RosterDump_GetSprites <- function(_bro)
{
    local parts = [];
    local hasSocket = false;
    local diagErr = "";
    try
    {
        foreach (slot in ::RosterDump_SpriteSlots)
        {
            try
            {
                local hasSp = false;
                try
                {
                    hasSp = _bro.hasSprite(slot);
                }
                catch (hsErr)
                {
                    if (diagErr == "") diagErr = "hasSprite(" + slot + "): " + hsErr;
                    continue;
                }
                if (!hasSp) continue;

                local sp = null;
                try
                {
                    sp = _bro.getSprite(slot);
                }
                catch (gsErr)
                {
                    if (diagErr == "") diagErr = "getSprite(" + slot + "): " + gsErr;
                    continue;
                }
                if (sp == null) continue;

                local hasBrush = false;
                try
                {
                    local hb = sp.HasBrush;
                    hasBrush = (typeof hb == "function") ? sp.HasBrush() : (hb ? true : false);
                }
                catch (hbErr)
                {
                    if (diagErr == "") diagErr = "HasBrush(" + slot + "): " + hbErr;
                    // Fallback: still attempt getBrush() directly below
                    hasBrush = true;
                }
                if (!hasBrush) continue;

                local bName = "";
                try
                {
                    local brush = sp.getBrush();
                    if (brush != null)
                    {
                        local bn = brush.Name;
                        bName = (typeof bn == "function") ? brush.Name() : bn;
                    }
                }
                catch (brErr)
                {
                    if (diagErr == "") diagErr = "getBrush(" + slot + "): " + brErr;
                    continue;
                }
                if (bName == null || bName == "") continue;

                local isHairOrBeard = (slot == "hair" || slot == "beard" || slot == "beard_top");
                local isVisible = true;
                try
                {
                    isVisible = sp.Visible ? true : false;
                }
                catch (visErr)
                {
                    isVisible = true;
                }

                if (isHairOrBeard)
                {
                    parts.push(slot + "=" + bName + (isVisible ? "" : ":h"));
                }
                else if (isVisible)
                {
                    if (slot == "socket") hasSocket = true;
                    parts.push(slot + "=" + bName);
                }
            }
            catch (slotErr)
            {
                if (diagErr == "") diagErr = "slot(" + slot + "): " + slotErr;
            }
        }

        if (parts.len() == 0)
        {
            if (!::RosterDump_SpriteDiagLogged)
            {
                ::RosterDump_SpriteDiagLogged = true;
                ::logInfo("[ROSTER_DUMP] Sprite inspect note (v1.1.1): no sprite layers collected" + (diagErr != "" ? " | firstErr=" + diagErr : ""));
            }
            return "None";
        }

        if (!hasSocket)
        {
            parts.insert(0, "socket=bust_base_player");
        }
    }
    catch (err)
    {
        if (!::RosterDump_SpriteDiagLogged)
        {
            ::RosterDump_SpriteDiagLogged = true;
            ::logError("[ROSTER_DUMP] Sprite export error: " + err);
        }
        return "None";
    }

    return parts.len() > 0 ? ::RosterDump_Join(parts, ",") : "None";
};

::RosterDump_ExportToLog <- function()
{
    try
    {
        if (!("World" in ::getroottable()) || ::World == null || ::World.getPlayerRoster() == null)
        {
            return;
        }

        local roster = ::World.getPlayerRoster().getAll();
        local day = ::World.getTime().Days;
        local companyName = "";
        local originName = "";
        try { companyName = ::World.Assets.getName(); } catch (cnErr) { companyName = ""; }
        try {
            local org = ::World.Assets.getOrigin();
            if (org != null) originName = org.getName();
        } catch (orErr) { originName = ""; }

        local out = "\n=== ROSTER_DUMP_START (Day " + day + ", Bros: " + roster.len() + ") ===\n";
        if (companyName != null && companyName != "") out += "Company: " + companyName + "\n";
        if (originName != null && originName != "") out += "Origin: " + originName + "\n";
        out += "Name | Lvl | PerkPts | Background | Mood | Base(Curr) HP(*) | Fat(*) | Res(*) | Init(*) | MAtk(*) | RAtk(*) | MDef(*) | RDef(*) | Traits | Perks | Sprites\n";

        foreach (bro in roster)
        {
            local b = bro.getBaseProperties();
            local c = bro.getCurrentProperties();
            local t = bro.getTalents();
            local skillsObj = bro.getSkills();
            local allSkills = ("m" in skillsObj && "Skills" in skillsObj.m)
                ? skillsObj.m.Skills
                : (("getAllSkillsOfType" in skillsObj) ? skillsObj.getAllSkillsOfType(::Const.SkillType.All) : []);

            local bg = "None";
            local traits = [];
            local perks = [];

            foreach (s in allSkills)
            {
                if (s == null) continue;
                if ("isGarbage" in s && s.isGarbage()) continue;

                local id = s.getID();
                local name = s.getName();
                local isPerk = s.isType(::Const.SkillType.Perk) || (typeof id == "string" && id.len() >= 5 && id.slice(0, 5) == "perk.");

                if (s.isType(::Const.SkillType.Background))
                {
                    bg = name + " [" + id + "]";
                }
                else if (isPerk)
                {
                    local pName = (name != null && name != "") ? name : id;
                    if (!::RosterDump_HasValue(perks, pName))
                    {
                        perks.push(pName);
                    }
                }
                else if (s.isType(::Const.SkillType.Trait) || s.isType(::Const.SkillType.PermanentInjury))
                {
                    traits.push(name + " [" + id + "]");
                }
            }

            local traitStr = traits.len() > 0 ? ::RosterDump_Join(traits, ", ") : "None";
            local perkStr  = perks.len() > 0  ? ::RosterDump_Join(perks, ", ")  : "None";
            local spriteStr = ::RosterDump_GetSprites(bro);
            local moodStr  = ("getMoodState" in bro) ? bro.getMoodState().tostring() : "?";
            local perkPts  = ("getPerkPoints" in bro) ? bro.getPerkPoints() : 0;

            out += bro.getName() + " | "
                + "Lvl " + bro.getLevel() + " | "
                + perkPts + "pp | "
                + bg + " | "
                + "Mood " + moodStr + " | "
                + b.Hitpoints + "(" + c.Hitpoints + ") [" + t[::Const.Attributes.Hitpoints] + "*] | "
                + b.Stamina + "(" + c.Stamina + ") [" + t[::Const.Attributes.Fatigue] + "*] | "
                + b.Bravery + "(" + c.Bravery + ") [" + t[::Const.Attributes.Bravery] + "*] | "
                + b.Initiative + "(" + c.Initiative + ") [" + t[::Const.Attributes.Initiative] + "*] | "
                + b.MeleeSkill + "(" + c.MeleeSkill + ") [" + t[::Const.Attributes.MeleeSkill] + "*] | "
                + b.RangedSkill + "(" + c.RangedSkill + ") [" + t[::Const.Attributes.RangedSkill] + "*] | "
                + b.MeleeDefense + "(" + c.MeleeDefense + ") [" + t[::Const.Attributes.MeleeDefense] + "*] | "
                + b.RangedDefense + "(" + c.RangedDefense + ") [" + t[::Const.Attributes.RangedDefense] + "*] | "
                + traitStr + " | "
                + perkStr + " | "
                + spriteStr + "\n";
        }

        out += "=== ROSTER_DUMP_END ===\n";
        ::logInfo(out);
    }
    catch (err)
    {
        ::logError("[ROSTER_DUMP] Export failed: " + err);
    }
};

mod.queue(function()
{
    mod.hook("scripts/states/world_state", function(q)
    {
        q.saveCampaign = @(__original) function(...)
        {
            ::RosterDump_ExportToLog();
            local args = [this];
            args.extend(vargv);
            return __original.acall(args);
        };
    });
});
