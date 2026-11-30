--!strict
-- ReplicatedStorage/PartyWorldConfig.luau
-- Configuracao central compartilhada entre Servidor e Cliente no Roblox Studio

local PartyWorldConfig = {}

PartyWorldConfig.Rooms = {
	DefaultMaxPlayers = 16,
	MinPlayers = 2,
	MaxPlayers = 20,
	CodeLength = 6,
}

PartyWorldConfig.Zones = {
	Plaza = Vector3.new(0, 6, 12),
	River = Vector3.new(-48, 6, 36),
	Painting = Vector3.new(54, 6, 30),
	Portal = Vector3.new(0, 6, -66),
	Grotto = Vector3.new(78, 10, -72),
}

PartyWorldConfig.Minigames = {
	FloorIsLava = {
		Id = "FloorIsLava",
		Title = "Floor Is Lava",
		Duration = 50,
		RewardWin = 110,
		RewardParticipate = 35,
		Spawn = Vector3.new(345, 38, -210),
	},
	SkyRace = {
		Id = "SkyRace",
		Title = "Sky Race",
		Duration = 65,
		RewardWin = 120,
		RewardParticipate = 38,
		Spawn = Vector3.new(345, 38, 0),
	},
	ColorChaos = {
		Id = "ColorChaos",
		Title = "Color Chaos",
		Duration = 55,
		RewardWin = 115,
		RewardParticipate = 35,
		Spawn = Vector3.new(345, 38, 225),
	},
	TreasureIsland = {
		Id = "TreasureIsland",
		Title = "Treasure Island",
		Duration = 55,
		RewardWin = 115,
		RewardParticipate = 38,
		Spawn = Vector3.new(-345, 38, -180),
	},
	BombTag = {
		Id = "BombTag",
		Title = "Bomb Tag",
		Duration = 50,
		RewardWin = 120,
		RewardParticipate = 36,
		Spawn = Vector3.new(-345, 38, 0),
	},
	PartyBuilder = {
		Id = "PartyBuilder",
		Title = "Party Builder",
		Duration = 60,
		RewardWin = 105,
		RewardParticipate = 40,
		IsCooperative = true,
		Spawn = Vector3.new(-345, 38, 255),
	},
}

PartyWorldConfig.Fishing = {
	CastCooldown = 2.0,
	Species = {
		{ Id = "carp_sky", Name = "Carpa Celeste", Rarity = "Comum", Coins = 18, Weight = 42 },
		{ Id = "tetra_coral", Name = "Tetra Coral", Rarity = "Comum", Coins = 22, Weight = 32 },
		{ Id = "perch_mint", Name = "Perca Esmeralda", Rarity = "Incomum", Coins = 40, Weight = 16 },
		{ Id = "koi_sunset", Name = "Koi Por-do-Sol", Rarity = "Raro", Coins = 85, Weight = 7 },
		{ Id = "angel_prism", Name = "Peixe-Anjo Prisma", Rarity = "Raro", Coins = 110, Weight = 2 },
		{ Id = "dragon_cloud", Name = "Dragao das Nuvens", Rarity = "Lendario", Coins = 250, Weight = 1 },
	},
}

function PartyWorldConfig.GetXpForNextLevel(level: number): number
	return 100 + (level - 1) * 65
end

return PartyWorldConfig
