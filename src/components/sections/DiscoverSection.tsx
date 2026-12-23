import React from 'react';
import { Box, Download, Layers, Sparkles, Cpu, Eye } from 'lucide-react';

const CAPABILITIES = [
  {
    icon: Eye,
    title: 'Custom GLSL Blue Iris',
    desc: 'Radial fiber striations, sapphire limbal ring, dynamic pupil dilation, lower caustic glow, and crisp dual studio catchlights.',
  },
  {
    icon: Layers,
    title: 'Velvet Fur & Rim Halo',
    desc: 'Procedural seamless fur bump/roughness maps, sculpted silhouette cheek/chest tufts, and a backlit Fresnel fuzz shader.',
  },
  {
    icon: Box,
    title: 'Genuine glTF 2.0 Asset',
    desc: 'Full hierarchical character rig exported directly to public/models/lumi.glb (1.2 MB) with named joints and touch zones.',
  },
  {
    icon: Cpu,
    title: 'Zero-Jank 60fps Engine',
    desc: 'All animations, damped gaze tracking, and scroll choreography run inside refs & useFrame without unnecessary React re-renders.',
  },
];

export const DiscoverSection: React.FC = () => {
  return (
    <section
      id="discover"
      className="relative z-20 w-full px-5 py-24 sm:px-8 md:px-12 lg:px-16"
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-12">
        {/* Header */}
        <div className="reveal-up flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <div className="space-y-3">
            <div className="glass-pill inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-lumi-accentDeep">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Design &amp; Craft</span>
            </div>
            <h2 className="font-display text-3xl font-extrabold leading-[1.05] tracking-[-0.03em] text-lumi-navy sm:text-4xl lg:text-5xl">
              Discover Lumi’s world.
            </h2>
            <p className="max-w-xl text-base leading-relaxed text-lumi-navySoft sm:text-lg">
              Crafted from original character turnaround art into a living, interactive 3D mascot with procedural shaders, tactile animations, and an exportable GLB rig.
            </p>
          </div>

          <a
            href="/models/lumi.glb"
            download="lumi.glb"
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-lumi-navy px-5 py-3 text-xs font-bold uppercase tracking-[0.1em] text-white shadow-glass transition hover:-translate-y-0.5 hover:bg-lumi-accentDeep"
          >
            <Download className="h-4 w-4" />
            <span>Download lumi.glb</span>
          </a>
        </div>

        {/* Hero showcase banner using original generated lumi-world.jpg */}
        <div className="reveal-up glass-panel overflow-hidden rounded-5xl p-3 sm:p-4">
          <div className="relative overflow-hidden rounded-[1.8rem]">
            <img
              src="/images/lumi-world.jpg"
              alt="Lumi floating among frosted glass spheres and soft pastel sky clouds"
              className="aspect-[16/9] w-full object-cover transition-transform duration-700 hover:scale-[1.02]"
              loading="lazy"
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#142D42]/60 via-[#142D42]/15 to-transparent p-6 sm:p-8">
              <span className="inline-block rounded-full bg-white/85 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-lumi-navy backdrop-blur">
                Original World Concept
              </span>
              <p className="mt-2 max-w-lg font-display text-lg font-bold text-white sm:text-2xl">
                Soft glass, sky-blue light, and a plush companion who moves with you.
              </p>
            </div>
          </div>
        </div>

        {/* Turnaround sheet + technical specs */}
        <div className="reveal-up grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="glass-panel flex flex-col gap-4 rounded-4xl p-4 sm:p-5 lg:col-span-7">
            <div className="flex items-center justify-between px-1">
              <div>
                <h3 className="font-display text-lg font-extrabold text-lumi-navy">
                  Character Turnaround Sheet
                </h3>
                <p className="text-xs text-lumi-navySoft">
                  Consistent silhouette across front, 3/4, profile, and back views.
                </p>
              </div>
              <span className="rounded-full bg-lumi-soft/75 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-lumi-navy">
                4-View Study
              </span>
            </div>
            <div className="overflow-hidden rounded-3xl border border-white/80 bg-[#EAF5FA]">
              <img
                src="/images/lumi-turnaround.jpg"
                alt="Lumi character turnaround sheet: front, three-quarter, side profile, and back views"
                className="w-full object-cover"
                loading="lazy"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
            {CAPABILITIES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="glass-panel glass-card-hover flex items-start gap-4 rounded-3xl p-5"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#CDEBFA] to-white text-lumi-accentDeep shadow-sm">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="font-display text-sm font-extrabold text-lumi-navy">
                      {item.title}
                    </h4>
                    <p className="text-xs leading-relaxed text-lumi-navySoft">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
