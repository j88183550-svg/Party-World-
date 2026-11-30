--!strict
-- ServerScriptService/FishingAndPainting.server.luau
-- Validacao no servidor de pesca (raridades) e pinturas (filtro TextService)

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TextService = game:GetService("TextService")

local PartyWorldConfig = require(ReplicatedStorage:WaitForChild("PartyWorldConfig"))
local Remotes = ReplicatedStorage:WaitForChild("Remotes")

local FishCatchFunc = Instance.new("RemoteFunction")
FishCatchFunc.Name = "FishCatch"
FishCatchFunc.Parent = Remotes

local SubmitPaintingFunc = Instance.new("RemoteFunction")
SubmitPaintingFunc.Name = "SubmitPainting"
SubmitPaintingFunc.Parent = Remotes

local GalleryUpdatedEvent = Instance.new("RemoteEvent")
GalleryUpdatedEvent.Name = "GalleryUpdated"
GalleryUpdatedEvent.Parent = Remotes

local LastCastTime: { [number]: number } = {}
local SharedGallery: { any } = {}

local function rollFishSpecies()
	local total = 0
	for _, sp in ipairs(PartyWorldConfig.Fishing.Species) do
		total += sp.Weight
	end
	local r = math.random() * total
	for _, sp in ipairs(PartyWorldConfig.Fishing.Species) do
		r -= sp.Weight
		if r <= 0 then return sp end
	end
	return PartyWorldConfig.Fishing.Species[1]
end

FishCatchFunc.OnServerInvoke = function(player: Player)
	local now = os.clock()
	if LastCastTime[player.UserId] and (now - LastCastTime[player.UserId]) < PartyWorldConfig.Fishing.CastCooldown then
		return { Ok = false, Message = "Aguarde antes de lancar novamente." }
	end
	LastCastTime[player.UserId] = now

	local species = rollFishSpecies()
	if _G.PartyWorldData then
		local profile = _G.PartyWorldData.Get(player)
		table.insert(profile.FishInventory, {
			Id = species.Id,
			Name = species.Name,
			Rarity = species.Rarity,
			CaughtAt = os.time(),
		})
		_G.PartyWorldData.GrantReward(player, species.Coins, 15)
	end

	return { Ok = true, Fish = species }
end

SubmitPaintingFunc.OnServerInvoke = function(player: Player, title: string, pixels: { string })
	if type(title) ~= "string" or type(pixels) ~= "table" then
		return { Ok = false, Message = "Dados invalidos." }
	end

	local filteredTitle = "Minha Pintura"
	local ok, result = pcall(function()
		local filterResult = TextService:FilterStringAsync(title:sub(1, 32), player.UserId)
		return filterResult:GetNonChatStringForBroadcastAsync()
	end)
	if ok and type(result) == "string" then
		filteredTitle = result
	end

	local entry = {
		Author = player.DisplayName,
		Title = filteredTitle,
		Pixels = pixels,
		CreatedAt = os.time(),
	}
	table.insert(SharedGallery, 1, entry)
	if #SharedGallery > 12 then
		table.remove(SharedGallery)
	end
	GalleryUpdatedEvent:FireAllClients(SharedGallery)
	return { Ok = true, Entry = entry }
end
