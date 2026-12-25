-- Crafting simulator data ("craft.<op>"): weighted affix pools from Path of Building, and an item read as the
-- simulator's state (paste or an equipped slot). Nothing of the build is changed except when `score` uses the shared
-- item trial (a copy in a slot). `s` is service.lua's shared table.
return function(s)
	local ops = {}

	local function array(t)
		return setmetatable(t, { __jsontype = "array" })
	end

	local function itemsTab()
		return assert(s.build().itemsTab, "Path of Building has no Items tab open")
	end

	local function entryOf(name, t)
		for _, tn in ipairs(t and { t } or data.itemBaseTypeList or {}) do
			for _, e in ipairs(data.itemBaseLists[tn] or {}) do
				if e.name == name then
					return e
				end
			end
		end
	end

	local function itemOf(entry)
		local raw = "Rarity: RARE\nRegex\n" .. entry.name
		local item
		if rawget(common.classes.Item, "Item") then
			item = new("Item"):Item(raw)
		else
			item = new("Item", raw)
		end
		if item.base ~= entry.base and item.SetBase then
			item:SetBase(entry.base)
		end
		return item
	end

	local function familyKey(mod, modId)
		local orderKey = {}
		for i, v in ipairs(mod.statOrder or {}) do
			orderKey[i] = tostring(v)
		end
		return mod.type .. ":" .. (mod.group or modId) .. ":" .. table.concat(orderKey, ",")
	end

	local function modLines(mod)
		local lines = {}
		for i, line in ipairs(mod) do
			lines[i] = line
		end
		return lines
	end

	local function tagsOf(mod)
		local tags = array({})
		local seen = {}
		local function push(t)
			if type(t) == "string" and t ~= "" and not seen[t] then
				seen[t] = true
				tags[#tags + 1] = t
			end
		end
		if type(mod.tags) == "table" then
			for k, v in pairs(mod.tags) do
				if type(k) == "string" and v then
					push(k)
				elseif type(v) == "string" then
					push(v)
				end
			end
		end
		-- Desecrated / veiled exclusive mods carry lord tags in modTags.
		if type(mod.modTags) == "table" then
			for _, v in ipairs(mod.modTags) do
				push(v)
			end
		end
		return tags
	end

	local function lordOf(tags)
		for _, t in ipairs(tags) do
			if t == "ulaman_mod" then
				return "ulaman"
			elseif t == "amanamu_mod" then
				return "amanamu"
			elseif t == "kurgal_mod" then
				return "kurgal"
			end
		end
	end

	local function addModToPool(byKey, order, item, modId, mod, exclusive)
		if not ((mod.type == "Prefix" or mod.type == "Suffix") and #mod > 0) then
			return
		end
		if item.CheckIfModIsDelve and item:CheckIfModIsDelve(mod) then
			return
		end
		local weight = item:GetModSpawnWeight(mod) or 0
		if weight <= 0 then
			return
		end
		local tags = tagsOf(mod)
		local key = (exclusive and "desecrated:" or "") .. familyKey(mod, modId)
		local fam = byKey[key]
		if not fam then
			fam = {
				id = key,
				kind = mod.type:lower(),
				group = tostring(mod.group or modId),
				sort = (mod.statOrder or {})[1] or 1e9,
				tiers = array({}),
				seen = {},
				exclusive = exclusive and true or nil,
				lord = lordOf(tags),
			}
			byKey[key] = fam
			order[#order + 1] = fam
		end
		local lines = modLines(mod)
		local sig = table.concat(lines, "\n")
		if not fam.seen[sig] then
			fam.seen[sig] = true
			fam.tiers[#fam.tiers + 1] = {
				id = modId,
				affix = mod.affix or "",
				level = mod.level or 1,
				lines = array(lines),
				weight = weight,
				tags = tags,
			}
		end
	end

	-- Bases the Craft item window lists, same shape as regex.bases.
	function ops.bases()
		local types = {}
		for _, t in ipairs(data.itemBaseTypeList or {}) do
			local names = {}
			for _, e in ipairs(data.itemBaseLists[t] or {}) do
				names[#names + 1] = e.name
			end
			if #names > 0 then
				types[#types + 1] = { type = t, bases = array(names) }
			end
		end
		table.sort(types, function(a, b)
			return a.type < b.type
		end)
		return { types = array(types) }
	end

	-- Weighted affix pool for base `a.base` (of type `a.type` when given). Each tier carries its spawn weight on that
	-- base, item-level requirement, group id, and optional tags.
	function ops.pool(a)
		local entry = entryOf(a.base, a.type)
		assert(entry, "Path of Building has no base " .. tostring(a.base))
		local base = entry.base
		local item = itemOf(entry)
		local affixes = item.affixes or {}
		local onlyExplicit = affixes == data.itemMods.Item and data.itemMods.Explicit
		local byKey, order = {}, {}
		for modId, mod in pairs(affixes) do
			if not onlyExplicit or onlyExplicit[modId] then
				addModToPool(byKey, order, item, modId, mod, false)
			end
		end
		-- Exclusive desecrated (lich) mods: data.itemMods.Desecrated / ModVeiled.
		local desecrated = data.itemMods and data.itemMods.Desecrated
		if type(desecrated) == "table" then
			for modId, mod in pairs(desecrated) do
				addModToPool(byKey, order, item, modId, mod, true)
			end
		end
		table.sort(order, function(x, y)
			if x.kind ~= y.kind then
				return x.kind == "prefix"
			end
			if x.sort ~= y.sort then
				return x.sort < y.sort
			end
			return x.id < y.id
		end)
		for _, fam in ipairs(order) do
			fam.seen, fam.sort = nil, nil
			table.sort(fam.tiers, function(x, y)
				if x.level ~= y.level then
					return x.level > y.level
				end
				return x.id < y.id
			end)
		end
		local implicits = array({})
		for line in tostring(base.implicit or ""):gmatch("[^\n]+") do
			implicits[#implicits + 1] = line
		end
		local prefixMax, suffixMax = 3, 3
		local typ = (base.type or ""):lower()
		if typ:find("jewel") then
			prefixMax, suffixMax = 2, 2
		end
		return {
			base = a.base,
			type = base.type .. (base.subType and (": " .. base.subType) or ""),
			itemClass = base.type or "",
			implicits = implicits,
			prefixMax = prefixMax,
			suffixMax = suffixMax,
			families = array(order),
		}
	end

	local function lineText(m)
		if type(m) == "table" then
			return m.line or m.text or m[1]
		end
		return m
	end

	local function skeleton(s)
		return tostring(s):lower():gsub("[%d%.]+", "#"):gsub("%s+", " "):gsub("[()%-]", "")
	end

	-- Match an explicit mod line to a pool family/tier by its text (POB's range form or rolled values).
	local function matchTier(pool, text, kind)
		local sk = skeleton(text)
		for _, fam in ipairs(pool.families or {}) do
			if not kind or fam.kind == kind then
				for _, tier in ipairs(fam.tiers or {}) do
					for _, line in ipairs(tier.lines or {}) do
						if line == text or skeleton(line) == sk then
							return fam, tier
						end
					end
				end
			end
		end
	end

	local function stateOf(item)
		local baseName = item.baseName or (item.base and item.base.name) or ""
		local pool = ops.pool({ base = baseName, type = item.type })
		local mods = array({})
		for _, m in ipairs(item.explicitModLines or {}) do
			local text = lineText(m)
			if type(text) == "string" and text ~= "" then
				local fam, tier = matchTier(pool, text, nil)
				mods[#mods + 1] = {
					kind = fam and fam.kind or "prefix",
					text = text,
					modId = tier and tier.id or nil,
					familyId = fam and fam.id or nil,
					group = fam and fam.group or nil,
					level = tier and tier.level or nil,
					fractured = type(m) == "table" and m.fractured and true or false,
					crafted = type(m) == "table" and m.crafted and true or false,
					unmatched = not fam and true or false,
				}
			end
		end
		-- Crafted lines (bench / essence-tagged in POB) sit beside explicits for slot counting
		for _, m in ipairs(item.craftedModLines or {}) do
			local text = lineText(m)
			if type(text) == "string" and text ~= "" then
				local fam, tier = matchTier(pool, text, nil)
				mods[#mods + 1] = {
					kind = fam and fam.kind or "prefix",
					text = text,
					modId = tier and tier.id or nil,
					familyId = fam and fam.id or nil,
					group = fam and fam.group or nil,
					level = tier and tier.level or nil,
					crafted = true,
					unmatched = not fam and true or false,
				}
			end
		end
		local RARITY = { [0] = "normal", [1] = "magic", [2] = "rare", [3] = "unique" }
		local rarity = type(item.rarity) == "number" and (RARITY[item.rarity] or "normal") or tostring(item.rarity or "NORMAL"):lower()
		if rarity == "relic" then
			rarity = "unique"
		end
		local unmatched = array({})
		for _, m in ipairs(mods) do
			if m.unmatched then
				unmatched[#unmatched + 1] = m.text
			end
		end
		return {
			base = baseName,
			type = pool.type,
			itemClass = pool.itemClass,
			itemLevel = tonumber(item.itemLevel) or tonumber(item.ilvl) or 1,
			rarity = rarity,
			prefixMax = pool.prefixMax,
			suffixMax = pool.suffixMax,
			implicits = pool.implicits,
			mods = mods,
			unmatched = unmatched,
			raw = item.GetRaw and item:GetRaw() or nil,
			name = item.name or item.title or baseName,
		}
	end

	-- `{ text }`: paste item text into a craft state (and its pool). `{ error }` when POB does not know the base.
	function ops.parse(a)
		local trial = assert(s.trial, "item trials are not loaded")
		local item, err = trial.makeItem(a.text)
		if not item then
			trial.clear()
			return { error = err or "Path of Building does not recognise this item" }
		end
		local ok, state = pcall(stateOf, item)
		trial.clear()
		if not ok then
			return { error = tostring(state) }
		end
		local pool = ops.pool({ base = state.base, type = item.type })
		return { item = state, pool = pool }
	end

	-- `{ slot }` or `{ id }`: an equipped item (or list item) as craft state.
	function ops.fromBuild(a)
		local t = itemsTab()
		local item
		if a.slot then
			local slot = assert(t.slots[a.slot], "no such slot")
			item = assert(t.items[slot.selItemId or 0], "slot is empty")
		else
			item = assert(t.items[tonumber(a.id) or 0], "no such item")
		end
		local state = stateOf(item)
		local pool = ops.pool({ base = state.base, type = item.type })
		return { item = state, pool = pool, slot = a.slot, id = item.id }
	end

	-- Equipped gear slots the player can load into the simulator.
	function ops.slots()
		local t = itemsTab()
		t:UpdateSockets()
		local slots = array({})
		for _, slot in ipairs(t.orderedSlots) do
			if slot:IsShown() then
				local item = t.items[slot.selItemId or 0]
				local jewel = slot.nodeId ~= nil
				local flask = slot.controls and slot.controls.activate ~= nil
				if item and not jewel and not flask then
					slots[#slots + 1] = {
						slot = slot.slotName,
						label = slot.label,
						id = item.id,
						name = item.name or item.title or "",
						base = item.baseName,
						rarity = item.rarity,
					}
				end
			end
		end
		return { slots = slots }
	end

	-- `{ raw, slot }`: score a crafted copy in `slot` without changing the build. Uses s.trial.
	function ops.score(a)
		local trial = assert(s.trial, "item trials are not loaded")
		local item, err = trial.makeItem(a.raw)
		if not item then
			trial.clear()
			return { error = err or "could not build item" }
		end
		local slotName = a.slot
		if not slotName then
			local fits = trial.fits(item)
			slotName = fits[1] and fits[1].name
		end
		if not slotName then
			trial.clear()
			return { error = "no slot fits this item" }
		end
		local out = trial.score(item, slotName)
		local base = trial.baseOutput()
		local ch = out and trial.changes(base, out) or {}
		trial.clear()
		return {
			slot = slotName,
			worth = { dps = ch.dps, ehp = ch.ehp, life = ch.life, es = ch.es },
			revision = s.build().outputRevision,
		}
	end

	return ops
end
