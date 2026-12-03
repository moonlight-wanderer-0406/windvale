"""Export an edited Windvale.blend, preserving the native water node tree."""
from pathlib import Path
import bpy


def export_assets(folder):
    folder.mkdir(parents=True, exist_ok=True)
    for name in ('current.png', 'ripples.png', 'summer-clouds.png'):
        image = bpy.data.images[name]
        if image.packed_file:
            (folder / name).write_bytes(image.packed_file.data)
        else:
            image.save_render(str(folder / name))

    # The browser reads the two wave images directly, including for CPU buoyancy.
    # Supply a light placeholder material for this geometry during glTF export.
    surface = bpy.data.objects['River_Surface_Water']
    native = surface.data.materials[0]
    temporary = bpy.data.materials.new('River playback')
    surface.data.materials[0] = temporary
    try:
        bpy.ops.export_scene.gltf(
            filepath=str(folder / 'town.glb'), export_format='GLB',
            export_yup=True, export_vertex_color='ACTIVE',
            export_all_vertex_colors=False, export_animations=False,
            export_cameras=False, export_lights=False, export_extras=True)
    finally:
        surface.data.materials[0] = native
        bpy.data.materials.remove(temporary)


if __name__ == '__main__':
    export_assets(Path(__file__).resolve().parents[1] / 'assets')

