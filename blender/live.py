"""Runs inside an open Blender window: shows build/live.blend and reloads it whenever a newer one is saved.
If you have changed something in the window yourself, it leaves your version alone and says so."""
import bpy, os
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'build'); PATH = os.path.join(ROOT, 'live.blend'); state = dict(t=0, setup=0, shot=0)
bpy.context.preferences.view.show_splash = False

def views():
    for w in bpy.context.window_manager.windows:
        for a in w.screen.areas:
            if a.type == 'VIEW_3D': yield w, a, a.spaces.active
def note(s):
    for w in bpy.context.window_manager.windows: w.workspace.status_text_set(s)
def setup(first):
    for w, a, s in views():
        if first and len(w.screen.areas) > 1:
            r = next(x for x in a.regions if x.type == 'WINDOW')
            with bpy.context.temp_override(window=w, area=a, region=r): bpy.ops.screen.screen_full_area(use_hide_panels=False)
            break
    for w, a, s in views():
        s.shading.type = 'RENDERED'; s.overlay.show_overlays = False; s.show_gizmo = False; s.show_region_ui = False; s.show_region_toolbar = False
        if first: s.region_3d.view_perspective = 'CAMERA'; s.region_3d.view_camera_zoom = 30
    note('Liquid Cat, live view. It refreshes by itself when a new version is ready. Middle-drag to look around, numpad 0 to go back to the camera.')
def tick():
    try: m = os.path.getmtime(PATH)
    except OSError: return 2
    if m > state['t']:
        if state['t'] and bpy.data.is_dirty: note('A newer version is ready. You have changed this one, so it has been left alone.'); return 4
        first = not state['t']; state['t'] = m; bpy.ops.wm.open_mainfile(filepath=PATH, load_ui=False); state['setup'] = 1 if first else 2; return .6
    if state['setup']: setup(state['setup'] == 1); state['setup'] = 0; state['shot'] = 9
    if state['shot']:
        state['shot'] -= 1
        if not state['shot']:
            w = bpy.context.window_manager.windows[0]
            with bpy.context.temp_override(window=w): bpy.ops.screen.screenshot(filepath=os.path.join(ROOT, 'live_window.png'))   # this Blender window only
    return 1.5
bpy.app.timers.register(tick, first_interval=1, persistent=True)
