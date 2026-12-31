//! How opinions travel across the planet: 12 questions in each of 793 provinces.
//! A province listens to its neighbours and to whoever is upwind, ignores views too far
//! from its own, and is held in place by any of the 48 living people who live there.
#![no_std]
use core::ptr::addr_of_mut;

const PLACES: usize = 1024;
const TOPICS: usize = 12;
const LINKS: usize = 32768;
const NEAR: f32 = 0.55; // views further apart than this are not listened to

static mut VIEW: [f32; PLACES * TOPICS] = [0.0; PLACES * TOPICS];
static mut NEXT: [f32; PLACES * TOPICS] = [0.0; PLACES * TOPICS];
static mut HOLD: [f32; PLACES * TOPICS] = [0.0; PLACES * TOPICS]; // 0 means nobody notable lives here
static mut START: [u32; PLACES + 1] = [0; PLACES + 1];
static mut FROM: [u32; LINKS] = [0; LINKS];
static mut WEIGHT: [f32; LINKS] = [0.0; LINKS];

#[panic_handler]
fn stop(_: &core::panic::PanicInfo) -> ! { loop {} }

#[no_mangle] pub extern "C" fn view() -> *mut f32 { addr_of_mut!(VIEW) as *mut f32 }
#[no_mangle] pub extern "C" fn hold() -> *mut f32 { addr_of_mut!(HOLD) as *mut f32 }
#[no_mangle] pub extern "C" fn start() -> *mut u32 { addr_of_mut!(START) as *mut u32 }
#[no_mangle] pub extern "C" fn from() -> *mut u32 { addr_of_mut!(FROM) as *mut u32 }
#[no_mangle] pub extern "C" fn weight() -> *mut f32 { addr_of_mut!(WEIGHT) as *mut f32 }
#[no_mangle] pub extern "C" fn max_links() -> u32 { LINKS as u32 }

fn noise(seed: &mut u32) -> f32 {
    *seed ^= *seed << 13; *seed ^= *seed >> 17; *seed ^= *seed << 5;
    (*seed as f32 / u32::MAX as f32) * 2.0 - 1.0
}

/// Let `rounds` months pass over the first `places` provinces.
#[no_mangle]
pub extern "C" fn step(places: u32, rounds: u32, seed: u32) {
    let places = (places as usize).min(PLACES);
    let mut seed = seed | 1;
    // SAFETY: wasm here is single threaded and nothing else holds these buffers during the call.
    let (view, next, hold, start, from, weight) = unsafe {
        (&mut *addr_of_mut!(VIEW), &mut *addr_of_mut!(NEXT), &*addr_of_mut!(HOLD), &*addr_of_mut!(START), &*addr_of_mut!(FROM), &*addr_of_mut!(WEIGHT))
    };
    for _ in 0..rounds {
        for p in 0..places {
            for t in 0..TOPICS {
                let mine = view[p * TOPICS + t];
                let (mut pull, mut total) = (0.0f32, 0.0f32);
                let (a, b) = (start[p] as usize, (start[p + 1] as usize).min(LINKS));
                for l in a..b {
                    let q = from[l] as usize;
                    if q >= places { continue; }
                    let gap = view[q * TOPICS + t] - mine;
                    if gap < NEAR && gap > -NEAR { pull += gap * weight[l]; total += weight[l]; }
                }
                let mut v = mine + noise(&mut seed) * 0.035;
                if total > 0.0 { v += 0.22 * pull / total; }
                let h = hold[p * TOPICS + t];
                if h != 0.0 { v += (h - v) * 0.35; }
                v += 0.03 * v * (1.0 - v * v); // people like to be sure
                next[p * TOPICS + t] = v.clamp(-1.0, 1.0);
            }
        }
        view[..places * TOPICS].copy_from_slice(&next[..places * TOPICS]);
    }
}
