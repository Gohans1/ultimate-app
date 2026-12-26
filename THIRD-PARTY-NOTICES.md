# Third-party notices

## Unicode License V3

`core/js/unicode_data.blood` is derived from the Unicode Character Database. Copyright © 1991-2026 Unicode, Inc.
The full text is in [licenses/unicode.txt](licenses/unicode.txt) and has to come with every copy of the app.

## Lumen

`apps/lumen` is rewritten in Blood from [Lumen](https://github.com/williamzxng/lumen-studio-lighting), commit `e7b6bef`:
its shaders, the shapes of its equipment, its looks, lessons and texts, and how it behaves. MIT License, copyright © 2026
William Zeng. The full text is in [apps/lumen/LICENSE-lumen](apps/lumen/LICENSE-lumen).

Its plaster is shaded after the EON model: Jamie Portsmouth, Peter Kutz and Stephen Hill,
[EON: A Practical Energy-Preserving Rough Diffuse BRDF](https://jcgt.org/published/0014/01/06/), Journal of Computer
Graphics Techniques 14 (1), 2025. The formula came with Lumen's shader; nothing of the paper's text or pictures is here.

## three.js

The shaders for materials, lights, shadows, reflections and colour in `apps/lumen/scene/glsl`, and the way the shapes in
`apps/lumen/gear` and `apps/lumen/model` are cut into triangles, follow [three.js](https://threejs.org) 0.188.0. MIT
License, copyright © 2010-2026 three.js authors. The full text is in [apps/lumen/LICENSE-three](apps/lumen/LICENSE-three).

## meshoptimizer

The decoders of compressed vertices and corners in `apps/lumen/model` (`vertices.blood`, `triangles.blood`) follow the
reference decoder of [meshoptimizer](https://github.com/zeux/meshoptimizer), and the packed examples in its tests are from
the tests of meshoptimizer. MIT License, copyright © 2016-2026 Arseny Kapoulkine. The full text is in
[apps/lumen/LICENSE-meshoptimizer](apps/lumen/LICENSE-meshoptimizer).
