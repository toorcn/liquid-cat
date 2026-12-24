#!/bin/zsh
# build/night.sh <2|3|4>: builds one night's room and bakes its light, about ten minutes on an M4
[[ $1 == [234] ]] || { echo 'which night? 2, 3 or 4'; exit 1 }
cd "$(dirname "$0")/.."; export NIGHT=$1; B="nice -n 12 blender -b --python blender/museum.py --"; f() { grep -E "BUILT|BAKED|DENOISED|PANOS|PROBES|EXPORT|PACKED|KB|rror" }
eval $B build 2>&1 | f; eval $B bake arch 512 2>&1 | f; eval $B bake props 400 2>&1 | f; eval $B denoise arch props 2>&1 | f; eval $B probes 2>&1 | f; nice python3 blender/textures.py light 2>&1 | f; eval $B export 2>&1 | f; echo NIGHT $1 READY
