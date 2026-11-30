--!strict
-- StarterPlayerScripts/CharacterAnimator.client.luau
-- Controlador de animacoes fluidas com transicoes suaves (FadeTime) e sincronizacao

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")

local player = Players.LocalPlayer
local ANIMATION_IDS = {
	Idle = "rbxassetid://0000000001",
	Walk = "rbxassetid://0000000002",
	Run = "rbxassetid://0000000003",
	Jump = "rbxassetid://0000000004",
	Fall = "rbxassetid://0000000005",
	Wave = "rbxassetid://0000000006",
	Dance = "rbxassetid://0000000007",
	Sit = "rbxassetid://0000000008",
	Fish = "rbxassetid://0000000009",
	Paint = "rbxassetid://0000000010",
	Celebrate = "rbxassetid://0000000011",
}

local function setupCharacter(character: Model)
	local humanoid = character:WaitForChild("Humanoid") :: Humanoid
	local animator = humanoid:WaitForChild("Animator") :: Animator
	local tracks: { [string]: AnimationTrack } = {}

	for name, assetId in pairs(ANIMATION_IDS) do
		local anim = Instance.new("Animation")
		anim.AnimationId = assetId
		local track = animator:LoadAnimation(anim)
		track.Priority = if name == "Wave" or name == "Dance" or name == "Celebrate"
			then Enum.AnimationPriority.Action
			else Enum.AnimationPriority.Movement
		tracks[name] = track
	end

	local currentTrack: AnimationTrack? = nil
	local function crossFadeTo(name: string, fadeTime: number)
		local nextTrack = tracks[name]
		if not nextTrack or currentTrack == nextTrack then return end
		if currentTrack then
			currentTrack:Stop(fadeTime)
		end
		nextTrack:Play(fadeTime)
		currentTrack = nextTrack
	end

	RunService.RenderStepped:Connect(function()
		local state = humanoid:GetState()
		local speed = humanoid.MoveDirection.Magnitude * humanoid.WalkSpeed
		if state == Enum.HumanoidStateType.Jumping then
			crossFadeTo("Jump", 0.12)
		elseif state == Enum.HumanoidStateType.Freefall then
			crossFadeTo("Fall", 0.18)
		elseif humanoid.Sit then
			crossFadeTo("Sit", 0.2)
		elseif speed > 18 then
			crossFadeTo("Run", 0.15)
		elseif speed > 1 then
			crossFadeTo("Walk", 0.18)
		else
			crossFadeTo("Idle", 0.25)
		end
	end)
end

player.CharacterAdded:Connect(setupCharacter)
if player.Character then
	setupCharacter(player.Character)
end
