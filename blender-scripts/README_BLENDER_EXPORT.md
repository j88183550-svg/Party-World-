# Blender -> Roblox Studio Pipeline (Party World)

Este projeto web executa personagens procedurais em Three.js no navegador em tempo real.
Para gerar os arquivos `.blend` e `.fbx` reais no **Blender** e importa-los no **Roblox Studio**:

## 1. Gerar os 4 Personagens no Blender
1. Instale o **Blender 3.6+** (ou 4.x).
2. Execute via terminal para gerar todos os FBXs automaticamente:
   ```bash
   blender --background --python generate_party_world_characters.py -- --export-dir ./exports
   ```
   Ou abra o Blender -> aba **Scripting** -> abra `generate_party_world_characters.py` -> clique em **Run Script**.

## 2. Estrutura de Colecoes Criada
Para cada personagem (`Leo_Hoodie`, `Maya_Skirt`, `Noah_Crown`, `Chloe_Headphones`):
- `<Nome>_Body` (Cabeca, olhos, bochechas, maos)
- `<Nome>_Hair` (Calota + mechas modeladas com curvas NURBS convertidas em malha)
- `<Nome>_Clothes` (Moletom/camiseta, calca larga/saia pregueada, tenis com sola)
- `<Nome>_Accessories` (Fones, presilha estrela, emblemas)
- `<Nome>_Rig` (Armature com ossos padrao R15 compativeis com Roblox)

## 3. Importar no Roblox Studio
1. No Roblox Studio, abra **Avatar -> Import 3D**.
2. Selecione `exports/Leo_Hoodie.fbx` (ou outro personagem).
3. Marque **Rig Type: R15** e confirme a importacao.
4. Salve o modelo em `ReplicatedStorage/CharacterTemplates/` para o `RoomService` e `CharacterCreator` aplicarem aos jogadores.
