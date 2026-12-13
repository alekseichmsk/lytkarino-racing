"""Bake the game's packed Poly Haven meshes with soft shadows.
Run from the repository root with Blender 4.3:
blender -b -t 4 --python tools_ph_trees/street_atlas.py
"""
import json
import math
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 12
scene.cycles.use_denoising = False
scene.cycles.transparent_max_bounces = 36
scene.cycles.max_bounces = 1
scene.cycles.seed = 427
scene.render.resolution_x, scene.render.resolution_y = 1280, 960
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.quality = 95
scene.render.filepath = str(ROOT / "tex/trees-street.webp")
scene.world = bpy.data.worlds.new("Skylight")
scene.world.use_nodes = True
sky = scene.world.node_tree.nodes.get("Background")
sky.inputs[0].default_value = (.72, .85, 1, 1)
sky.inputs[1].default_value = 1.14
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
bpy.ops.object.camera_add(location=(2, -16, 1.5), rotation=(math.pi / 2, 0, 0))
scene.camera = bpy.context.object
scene.camera.data.type = "ORTHO"
scene.camera.data.ortho_scale = 4
bpy.ops.object.light_add(type="SUN")
sun = bpy.context.object
sun.data.energy = 5.7
sun.data.angle = .18
sun.data.color = (1, .925, .77)
sun.rotation_euler = Vector((.66, .38, -.9)).to_track_quat("-Z", "Y").to_euler()

data = (ROOT / "data/trees.bin").read_bytes()
trees = json.loads((ROOT / "data/trees.json").read_text())


def unpack(part):
    def read(k, dtype):
        offset, count = part[k]
        return np.frombuffer(data, dtype, count, offset)
    pos = read("p", "<i2").reshape(-1, 3) / 500
    # Same root envelope as RacingScenery.shapeTree.
    y = np.maximum(pos[:, 1], 0)
    limit = .88 + y*.7 + y*y*.12
    pos[:, [0, 2]] *= np.minimum(1, limit/np.maximum(.001, np.linalg.norm(pos[:, [0, 2]], axis=1)))[:, None]
    return pos, read("u", "<i2").reshape(-1, 2)/1000, read("i", "<u4" if part["i32"] else "<u2")


def plant(tile, parts):
    all_pos = np.concatenate([a[0] for a in parts])
    size = max(np.ptp(all_pos[:, 0]), np.ptp(all_pos[:, 2]), all_pos[:, 1].max())*1.04
    centre = (all_pos[:, 0].max()+all_pos[:, 0].min())*.5
    print(tile, "scale", round(size, 4), "centre", round(centre, 4), flush=True)
    for pos, uv, ids, name, leaves in parts:
        mesh = bpy.data.meshes.new(name)
        coords = np.column_stack(((pos[:, 0]-centre)/size+tile % 4+.5,
                                  -pos[:, 2]/size - (tile//4)*3,
                                  pos[:, 1]/size+tile//4))
        mesh.from_pydata(coords.tolist(), [], ids.reshape(-1, 3).tolist())
        mesh.uv_layers.new().data.foreach_set("uv", uv[ids].astype(np.float32).ravel())
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        scene.collection.objects.link(obj)
        material = bpy.data.materials.new(name)
        material.use_nodes = True
        mesh.materials.append(material)
        nodes, connect = material.node_tree.nodes, material.node_tree.links.new
        nodes.clear()
        tex = nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(str(ROOT / "tex" / name), check_existing=True)
        base = nodes.new("ShaderNodeBsdfDiffuse")
        connect(tex.outputs[0], base.inputs[0])
        shade = base.outputs[0]
        if leaves:
            through = nodes.new("ShaderNodeBsdfTranslucent")
            connect(tex.outputs[0], through.inputs[0])
            mix = nodes.new("ShaderNodeMixShader")
            mix.inputs[0].default_value = .33
            connect(shade, mix.inputs[1])
            connect(through.outputs[0], mix.inputs[2])
            cutout = nodes.new("ShaderNodeMixShader")
            connect(tex.outputs[1], cutout.inputs[0])
            connect(nodes.new("ShaderNodeBsdfTransparent").outputs[0], cutout.inputs[1])
            connect(mix.outputs[0], cutout.inputs[2])
            shade = cutout.outputs[0]
        connect(shade, nodes.new("ShaderNodeOutputMaterial").inputs[0])


kinds = ["birch", "spruce", "pine", "linden", "poplar", "maple", "rowan", "popcut"]
for tile, kind in enumerate(kinds):
    v = trees[kind]["v"][0]
    plant(tile, [(*unpack(v["b"]), "bark_"+v["bark"]+".jpg", False),
                 (*unpack(v["l"]), "leaf_"+v["leaf"], True)])

bush = json.loads((ROOT / "models/bush_rooibos.json").read_text())[0]
raw = (ROOT / "models/bush_rooibos.bin").read_bytes()
n = bush["n"]
plant(8, [(np.frombuffer(raw, "<i2", n*3).reshape(-1, 3)/8000,
           np.frombuffer(raw, "<u2", n*2, (n*9+1)//2*2).reshape(-1, 2)/65535,
           np.frombuffer(raw, "<u2", bush["ni"], bush["io"]), "bush_rooibos_512.webp", True)])
plant(9, [(np.array([[-.42, 0, 0], [.42, 0, 0], [-.42, .62, 0], [.42, .62, 0]]),
           np.array([[.04, .69], [.31, .69], [.04, .97], [.31, .97]]),
           np.array([0, 1, 2, 2, 1, 3]), "gnd/clumps_512.webp", True)])
bpy.ops.render.render(write_still=True)
