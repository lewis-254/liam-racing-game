// The picture a device starts with: strong enough to impress, never so heavy that it stutters.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TIER_NAMES, tierFor } from '../public/src/core/quality.js';

const DEVICES = [
  ['MacBook Air M1', { chip: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)', cores: 8, memory: 8 }, 'high'],
  ['a gaming PC', { chip: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002503) Direct3D11 vs_5_0 ps_5_0, D3D11)', cores: 16, memory: 8 }, 'high'],
  ['a PC with a Radeon card', { chip: 'ANGLE (AMD, AMD Radeon RX 6600 (0x000073FF) Direct3D11 vs_5_0 ps_5_0, D3D11)', cores: 12, memory: 8 }, 'high'],
  [
    'an office laptop with eight threads',
    { chip: 'ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)', cores: 8, memory: 8 },
    'medium',
  ],
  [
    'a newer laptop',
    { chip: 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x00009A49) Direct3D11 vs_5_0 ps_5_0, D3D11)', cores: 8, memory: 8 },
    'medium',
  ],
  [
    'a laptop with Radeon Graphics',
    { chip: 'ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001638) Direct3D11 vs_5_0 ps_5_0, D3D11)', cores: 12, memory: 8 },
    'medium',
  ],
  ['an old laptop', { chip: 'ANGLE (Intel, Intel(R) HD Graphics 4000 (0x00000166) Direct3D11 vs_5_0 ps_5_0, D3D11)', cores: 4, memory: 4 }, 'low'],
  [
    'a browser without a graphics card',
    { chip: 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)', cores: 8, memory: 8 },
    'low',
  ],
  ['an iPhone', { chip: 'Apple GPU', touch: true, cores: 6 }, 'medium'],
  ['Safari on a Mac', { chip: 'Apple GPU', cores: 8 }, 'high'],
  ['a cheap Android phone', { chip: 'ANGLE (ARM, Mali-G52 MC2, OpenGL ES 3.2)', touch: true, cores: 8, memory: 4 }, 'low'],
  ['another one', { chip: 'ANGLE (Qualcomm, Adreno (TM) 610, OpenGL ES 3.2)', touch: true, cores: 8, memory: 4 }, 'low'],
  ['a good Android phone', { chip: 'ANGLE (Qualcomm, Adreno (TM) 740, OpenGL ES 3.2)', touch: true, cores: 8, memory: 8 }, 'medium'],
  ['a good phone with a Mali', { chip: 'ANGLE (ARM, Mali-G715, OpenGL ES 3.2)', touch: true, cores: 8, memory: 8 }, 'medium'],
  ['an iPad', { chip: 'Apple GPU', touch: true, cores: 8 }, 'medium'],
  ['a budget phone of this year', { chip: 'ANGLE (ARM, Mali-G310, OpenGL ES 3.2)', touch: true, cores: 8, memory: 8 }, 'low'],
  ['a budget phone with eight cores and a Mali-G57', { chip: 'ANGLE (ARM, Mali-G57 MC2, OpenGL ES 3.2)', touch: true, cores: 8, memory: 8 }, 'low'],
  ['a mid-range phone', { chip: 'ANGLE (Qualcomm, Adreno (TM) 619, OpenGL ES 3.2)', touch: true, cores: 8, memory: 6 }, 'low'],
  ['an older flagship', { chip: 'ANGLE (Qualcomm, Adreno (TM) 650, OpenGL ES 3.2)', touch: true, cores: 8, memory: 8 }, 'medium'],
  [
    'a phone with a PowerVR chip',
    { chip: 'ANGLE (Imagination Technologies, PowerVR Rogue GE8320, OpenGL ES 3.2)', touch: true, cores: 8, memory: 4 },
    'low',
  ],
  [
    'a phone with an Xclipse chip',
    { chip: 'ANGLE (Samsung Electronics Co., Ltd., Samsung Xclipse 920, OpenGL ES 3.2)', touch: true, cores: 8, memory: 8 },
    'medium',
  ],
  ['a phone whose browser hides the chip', { chip: 'Adreno (TM) 6xx', touch: true, cores: 8, memory: undefined }, 'low'],
  ['a phone that says nothing', { touch: true, cores: undefined, memory: undefined }, 'low'],
  ['a computer that says nothing', { cores: undefined, memory: undefined }, 'medium'],
];

for (const [name, device, want] of DEVICES)
  test(`${name} starts on ${want}`, () => {
    assert.equal(tierFor(device), want);
    assert.ok(TIER_NAMES.includes(want));
  });
