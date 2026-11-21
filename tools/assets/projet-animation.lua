-- Produit le projet natif à partir du manifeste et des PNG gardés par decouper.py.
local fichier = assert(io.open(app.params.manifeste, "r"))
local manifeste = json.decode(fichier:read("a"))
fichier:close()

local function charger(id)
    local chemin = app.fs.joinPath(app.params.cutouts, id .. ".png")
    return Image { fromFile = chemin }
end

assert(#manifeste.animations > 0, "Le manifeste ne contient aucune animation")
local premiere = manifeste.tags[manifeste.animations[1]].frames[1]
local reference = charger(premiere)
local sprite = Sprite(reference.width, reference.height, ColorMode.RGB)
local indice = 1
local plages = {}

for numero, nom in ipairs(manifeste.animations) do
    local animation = manifeste.tags[nom]
    local calque = numero == 1 and sprite.layers[1] or sprite:newLayer()
    calque.name = nom
    local debut = indice
    for i, id in ipairs(animation.frames) do
        local image = charger(id)
        assert(image.width == sprite.width and image.height == sprite.height, "Dimensions discordantes : " .. id)
        local frame = indice == 1 and sprite.frames[1] or sprite:newEmptyFrame()
        frame.duration = animation.durations[i] / 1000
        sprite:newCel(calque, frame, image, Point(0, 0))
        indice = indice + 1
    end
    plages[numero] = { debut, indice - 1 }
end

-- Aseprite étend les tags voisins quand on ajoute des cadres.
for numero, nom in ipairs(manifeste.animations) do
    local plage = plages[numero]
    local tag = sprite:newTag(plage[1], plage[2])
    tag.name = nom
end

assert(sprite:saveAs(app.params.sortie), "Écriture du projet impossible")
