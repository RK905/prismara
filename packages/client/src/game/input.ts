/**
 * Movement and camera input that is not the keyboard: the on-screen stick and a gamepad.
 * World reads `moveX/moveZ` and `jump` each frame next to its own key set, and calls `pollPad`
 * once a frame for everything a pad does.
 */

export type InputMode = "kbm" | "touch" | "pad";

/** What a pad button press asks the game to do. World decides what each one means right now. */
export type PadAction =
  | "skill0" | "skill1" | "skill2" | "skill3" | "skill4"
  | "jump" | "interact" | "mount" | "snap" | "bag" | "quests" | "place" | "break" | "cycle";

/** Standard-mapping button indexes: https://w3c.github.io/gamepad/#remapping */
const BUTTONS: [number, PadAction][] = [
  [0, "jump"], // A / cross
  [2, "skill0"], // X / square
  [3, "skill1"], // Y / triangle
  [1, "skill2"], // B / circle
  [5, "skill3"], // RB
  [7, "skill4"], // RT
  [4, "interact"], // LB
  [6, "mount"], // LT
  [11, "snap"], // right stick click
  [9, "bag"], // start
  [8, "quests"], // select
  [15, "place"], // d-pad right
  [14, "break"], // d-pad left
  [10, "cycle"], // left stick click
];
const DEAD = 0.18;
const LOOK_YAW = 2.6; // radians a second at full tilt
const LOOK_PITCH = 1.5;
const ZOOM = 9; // distance units a second on the d-pad

/** A stick axis with the slack in the middle taken out, so the rest of the travel still reaches 1. */
function axis(v: number | undefined): number {
  const a = Math.abs(v ?? 0);
  if (a < DEAD) return 0;
  return Math.sign(v!) * Math.min(1, (a - DEAD) / (1 - DEAD));
}

export function coarsePointer(): boolean {
  return typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
}

export class Input {
  /** The on-screen stick: x is right, z is toward the camera, length at most 1. */
  stickX = 0;
  stickZ = 0;
  /** The on-screen jump button is held. */
  jumpHeld = false;

  private padX = 0;
  private padZ = 0;
  private padJump = false;
  private held = new Set<number>();

  mode: InputMode = coarsePointer() ? "touch" : "kbm";

  constructor(private onMode: (mode: InputMode) => void) {}

  /** Whatever was used last decides which hints the HUD shows. */
  used(mode: InputMode) {
    if (mode === this.mode) return;
    this.mode = mode;
    this.onMode(mode);
  }

  get moveX() {
    return this.stickX + this.padX;
  }
  get moveZ() {
    return this.stickZ + this.padZ;
  }
  get jump() {
    return this.jumpHeld || this.padJump;
  }

  setStick(x: number, z: number) {
    this.stickX = x;
    this.stickZ = z;
    if (x || z) this.used("touch");
  }

  /** Let go of everything, e.g. when the window loses focus. */
  release() {
    this.stickX = this.stickZ = this.padX = this.padZ = 0;
    this.jumpHeld = this.padJump = false;
  }

  /**
   * Read the first connected pad. Sticks are held state; buttons fire `act` once per press.
   * Returns how far the right stick and d-pad want the camera turned and zoomed this frame.
   */
  pollPad(dt: number, act: (action: PadAction) => void): { yaw: number; pitch: number; zoom: number } {
    const look = { yaw: 0, pitch: 0, zoom: 0 };
    const pads = typeof navigator.getGamepads === "function" ? navigator.getGamepads() : [];
    let pad: Gamepad | null = null;
    for (const p of pads) if (p && p.connected && p.buttons.length >= 12) { pad = p; break; }
    if (!pad) {
      this.padX = this.padZ = 0;
      this.padJump = false;
      this.held.clear();
      return look;
    }
    this.padX = axis(pad.axes[0]);
    this.padZ = axis(pad.axes[1]);
    const rx = axis(pad.axes[2]);
    const ry = axis(pad.axes[3]);
    look.yaw = -rx * LOOK_YAW * dt;
    look.pitch = ry * LOOK_PITCH * dt;
    if (pad.buttons[12]?.pressed) look.zoom -= ZOOM * dt;
    if (pad.buttons[13]?.pressed) look.zoom += ZOOM * dt;
    this.padJump = !!pad.buttons[0]?.pressed;
    let any = this.padX !== 0 || this.padZ !== 0 || rx !== 0 || ry !== 0 || look.zoom !== 0;
    for (const [index, action] of BUTTONS) {
      const down = !!pad.buttons[index]?.pressed;
      if (down) any = true;
      if (down && !this.held.has(index)) {
        this.held.add(index);
        act(action);
      } else if (!down) this.held.delete(index);
    }
    if (any) this.used("pad");
    return look;
  }
}
