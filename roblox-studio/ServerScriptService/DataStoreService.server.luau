--!strict
-- ServerScriptService/DataStoreService.server.luau
-- Persistencia segura de moedas, nivel, XP, roupas, peixes e pinturas via DataStoreService

local DataStoreService = game:GetService("DataStoreService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local PartyWorldConfig = require(ReplicatedStorage:WaitForChild("PartyWorldConfig"))
local ProfileStore = DataStoreService:GetDataStore("PartyWorld_Profiles_v1")

export type PlayerProfile = {
	Coins: number,
	Level: number,
	XP: number,
	OwnedItems: { string },
	FishInventory: { any },
	Avatar: { [string]: any },
}

local DEFAULT_PROFILE: PlayerProfile = {
	Coins = 150,
	Level = 1,
	XP = 0,
	OwnedItems = { "leo_star", "maya_bow" },
	FishInventory = {},
	Avatar = {
		Preset = "Leo_Hoodie",
		TopColor = "#1E222D",
		BottomColor = "#232834",
		Accessory = "none",
	},
}

local Profiles: { [number]: PlayerProfile } = {}
local Remotes = ReplicatedStorage:FindFirstChild("Remotes") or Instance.new("Folder")
Remotes.Name = "Remotes"
Remotes.Parent = ReplicatedStorage

local GetProfileFunc = Instance.new("RemoteFunction")
GetProfileFunc.Name = "GetProfile"
GetProfileFunc.Parent = Remotes

local ProfileUpdatedEvent = Instance.new("RemoteEvent")
ProfileUpdatedEvent.Name = "ProfileUpdated"
ProfileUpdatedEvent.Parent = Remotes

local function deepCopy(t: any): any
	if type(t) ~= "table" then return t end
	local copy = {}
	for k, v in pairs(t) do
		copy[k] = deepCopy(v)
	end
	return copy
end

local function loadWithRetry(key: string): PlayerProfile
	for attempt = 1, 3 do
		local ok, result = pcall(function()
			return ProfileStore:GetAsync(key)
		end)
		if ok then
			if type(result) == "table" then
				return result :: PlayerProfile
			end
			return deepCopy(DEFAULT_PROFILE)
		end
		task.wait(0.8 * attempt)
	end
	return deepCopy(DEFAULT_PROFILE)
end

local function saveWithRetry(key: string, data: PlayerProfile)
	for attempt = 1, 3 do
		local ok = pcall(function()
			ProfileStore:SetAsync(key, data)
		end)
		if ok then return end
		task.wait(0.8 * attempt)
	end
end

local PlayerDataAPI = {}

function PlayerDataAPI.Get(player: Player): PlayerProfile
	return Profiles[player.UserId] or deepCopy(DEFAULT_PROFILE)
end

function PlayerDataAPI.GrantReward(player: Player, coins: number, xp: number)
	local profile = Profiles[player.UserId]
	if not profile then return end
	profile.Coins += math.max(0, math.floor(coins))
	profile.XP += math.max(0, math.floor(xp))
	while profile.XP >= PartyWorldConfig.GetXpForNextLevel(profile.Level) do
		profile.XP -= PartyWorldConfig.GetXpForNextLevel(profile.Level)
		profile.Level += 1
	end
	ProfileUpdatedEvent:FireClient(player, profile)
end

Players.PlayerAdded:Connect(function(player)
	local key = "player_" .. tostring(player.UserId)
	Profiles[player.UserId] = loadWithRetry(key)
	ProfileUpdatedEvent:FireClient(player, Profiles[player.UserId])
end)

Players.PlayerRemoving:Connect(function(player)
	local profile = Profiles[player.UserId]
	if profile then
		saveWithRetry("player_" .. tostring(player.UserId), profile)
		Profiles[player.UserId] = nil
	end
end)

game:BindToClose(function()
	for userId, profile in pairs(Profiles) do
		saveWithRetry("player_" .. tostring(userId), profile)
	end
end)

GetProfileFunc.OnServerInvoke = function(player)
	return PlayerDataAPI.Get(player)
end

_G.PartyWorldData = PlayerDataAPI
