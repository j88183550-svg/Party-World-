--!strict
-- ServerScriptService/MinigameService.server.luau
-- Arquitetura extensivel de minijogos multiplayer com contagem regressiva, regras e recompensas

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local PartyWorldConfig = require(ReplicatedStorage:WaitForChild("PartyWorldConfig"))
local Remotes = ReplicatedStorage:WaitForChild("Remotes")

local MinigameEvent = Instance.new("RemoteEvent")
MinigameEvent.Name = "MinigameEvent"
MinigameEvent.Parent = Remotes

local ActiveMatch = false
local Registry: { [string]: { Start: (players: { Player }) -> () } } = {}

local function teleportPlayers(players: { Player }, origin: Vector3)
	for i, player in ipairs(players) do
		local char = player.Character
		local root = char and char:FindFirstChild("HumanoidRootPart") :: BasePart?
		if root then
			local angle = (i / math.max(1, #players)) * math.pi * 2
			root.CFrame = CFrame.new(origin + Vector3.new(math.cos(angle) * 6, 2, math.sin(angle) * 6))
		end
	end
end

local function finishMatch(minigameDef: any, winners: { Player }, participants: { Player })
	local isCoop = minigameDef.IsCooperative == true
	for _, player in ipairs(participants) do
		local isWinner = isCoop or (table.find(winners, player) ~= nil)
		local coins = if isWinner then minigameDef.RewardWin else minigameDef.RewardParticipate
		local xp = if isWinner then 65 else 28
		if _G.PartyWorldData then
			_G.PartyWorldData.GrantReward(player, coins, xp)
		end
	end
	MinigameEvent:FireAllClients({ Type = "Results", MinigameId = minigameDef.Id, Winners = winners, TeamWin = isCoop })
	task.wait(5)
	teleportPlayers(participants, PartyWorldConfig.Zones.Plaza)
	ActiveMatch = false
end

-- Registro modular dos 6 novos minijogos (FloorIsLava, SkyRace, ColorChaos, TreasureIsland, BombTag, PartyBuilder)
local MinigameIds: { string } = {}
for id, def in pairs(PartyWorldConfig.Minigames) do
	table.insert(MinigameIds, id)
	Registry[id] = {
		Start = function(participants: { Player })
			teleportPlayers(participants, def.Spawn)
			for count = 3, 1, -1 do
				MinigameEvent:FireAllClients({ Type = "Countdown", Value = count, Title = def.Title })
				task.wait(1)
			end
			MinigameEvent:FireAllClients({ Type = "Start", MinigameId = def.Id, Duration = def.Duration })
			task.wait(def.Duration)
			local winner = participants[1]
			finishMatch(def, if winner then { winner } else {}, participants)
		end,
	}
end

MinigameEvent.OnServerEvent:Connect(function(player, action: string, minigameId: string)
	if action ~= "RequestStart" or ActiveMatch then return end
	local chosenId = minigameId
	if minigameId == "Random" and #MinigameIds > 0 then
		chosenId = MinigameIds[math.random(1, #MinigameIds)]
	end
	local handler = Registry[chosenId]
	if not handler then return end
	ActiveMatch = true
	local participants = game:GetService("Players"):GetPlayers()
	task.spawn(function()
		handler.Start(participants)
	end)
end)
