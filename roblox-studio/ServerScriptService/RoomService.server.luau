--!strict
-- ServerScriptService/RoomService.server.luau
-- Sistema real de salas publicas/privadas por codigo, anfitriao, convites e teletransporte

local HttpService = game:GetService("HttpService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local PartyWorldConfig = require(ReplicatedStorage:WaitForChild("PartyWorldConfig"))
local Remotes = ReplicatedStorage:WaitForChild("Remotes")

local RoomActionFunc = Instance.new("RemoteFunction")
RoomActionFunc.Name = "RoomAction"
RoomActionFunc.Parent = Remotes

local RoomSyncEvent = Instance.new("RemoteEvent")
RoomSyncEvent.Name = "RoomSync"
RoomSyncEvent.Parent = Remotes

local TeleportZoneEvent = Instance.new("RemoteEvent")
TeleportZoneEvent.Name = "TeleportZone"
TeleportZoneEvent.Parent = Remotes

type Room = {
	Id: string,
	Name: string,
	Code: string,
	IsPublic: boolean,
	HostUserId: number,
	MaxPlayers: number,
	Members: { Player },
}

local RoomsByCode: { [string]: Room } = {}
local PlayerRoomCode: { [number]: string } = {}

local function generateCode(): string
	local chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
	local code = ""
	for i = 1, PartyWorldConfig.Rooms.CodeLength do
		local idx = math.random(1, #chars)
		code ..= string.sub(chars, idx, idx)
	end
	return code
end

local function broadcastRooms()
	local summary = {}
	for _, room in pairs(RoomsByCode) do
		if room.IsPublic then
			table.insert(summary, {
				Code = room.Code,
				Name = room.Name,
				HostUserId = room.HostUserId,
				PlayerCount = #room.Members,
				MaxPlayers = room.MaxPlayers,
			})
		end
	end
	RoomSyncEvent:FireAllClients({ Type = "PublicRooms", Rooms = summary })
end

-- Cria uma sala publica inicial da Ilha Social
local defaultRoom: Room = {
	Id = HttpService:GenerateGUID(false),
	Name = "Ilha Principal #1",
	Code = "PARTY1",
	IsPublic = true,
	HostUserId = 0,
	MaxPlayers = 16,
	Members = {},
}
RoomsByCode[defaultRoom.Code] = defaultRoom

local function joinRoom(player: Player, code: string): (boolean, string)
	local target = RoomsByCode[string.upper(code)]
	if not target then
		return false, "Sala nao encontrada."
	end
	if #target.Members >= target.MaxPlayers then
		return false, "Sala lotada."
	end

	-- Remove da sala anterior
	local prevCode = PlayerRoomCode[player.UserId]
	if prevCode and RoomsByCode[prevCode] then
		local prev = RoomsByCode[prevCode]
		local idx = table.find(prev.Members, player)
		if idx then table.remove(prev.Members, idx) end
	end

	table.insert(target.Members, player)
	PlayerRoomCode[player.UserId] = target.Code
	if target.HostUserId == 0 then
		target.HostUserId = player.UserId
	end
	broadcastRooms()
	return true, target.Code
end

RoomActionFunc.OnServerInvoke = function(player, action: string, payload: any)
	if typeof(action) ~= "string" then
		return { Ok = false, Message = "Acao invalida." }
	end

	if action == "CreateRoom" and type(payload) == "table" then
		local name = tostring(payload.Name or (player.DisplayName .. " Sala")):sub(1, 32)
		local isPublic = payload.IsPublic == true
		local maxP = math.clamp(tonumber(payload.MaxPlayers) or 12, PartyWorldConfig.Rooms.MinPlayers, PartyWorldConfig.Rooms.MaxPlayers)
		local code = generateCode()
		while RoomsByCode[code] do
			code = generateCode()
		end
		RoomsByCode[code] = {
			Id = HttpService:GenerateGUID(false),
			Name = name,
			Code = code,
			IsPublic = isPublic,
			HostUserId = player.UserId,
			MaxPlayers = maxP,
			Members = {},
		}
		local ok, msg = joinRoom(player, code)
		return { Ok = ok, Code = msg }
	elseif action == "JoinByCode" and type(payload) == "table" then
		local ok, msg = joinRoom(player, tostring(payload.Code or ""))
		return { Ok = ok, Message = msg }
	elseif action == "KickPlayer" and type(payload) == "table" then
		local roomCode = PlayerRoomCode[player.UserId]
		local room = roomCode and RoomsByCode[roomCode]
		if not room or room.HostUserId ~= player.UserId then
			return { Ok = false, Message = "Apenas o anfitriao pode remover jogadores." }
		end
		local targetUserId = tonumber(payload.TargetUserId)
		for _, member in ipairs(room.Members) do
			if member.UserId == targetUserId and member ~= player then
				joinRoom(member, "PARTY1")
				return { Ok = true }
			end
		end
		return { Ok = false, Message = "Jogador nao encontrado na sala." }
	end

	return { Ok = false, Message = "Acao desconhecida." }
end

TeleportZoneEvent.OnServerEvent:Connect(function(player, zoneKey: string)
	local targetPos = (PartyWorldConfig.Zones :: any)[zoneKey]
	if typeof(targetPos) ~= "Vector3" then return end
	local character = player.Character
	local root = character and character:FindFirstChild("HumanoidRootPart") :: BasePart?
	if root then
		root.CFrame = CFrame.new(targetPos)
	end
end)

Players.PlayerAdded:Connect(function(player)
	joinRoom(player, "PARTY1")
end)

Players.PlayerRemoving:Connect(function(player)
	local code = PlayerRoomCode[player.UserId]
	if code and RoomsByCode[code] then
		local room = RoomsByCode[code]
		local idx = table.find(room.Members, player)
		if idx then table.remove(room.Members, idx) end
		if room.HostUserId == player.UserId and #room.Members > 0 then
			room.HostUserId = room.Members[1].UserId
		end
	end
	PlayerRoomCode[player.UserId] = nil
	broadcastRooms()
end)
