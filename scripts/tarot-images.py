"""타로 22장 그림 만들기 (이 컴퓨터의 ComfyUI + FLUX.2 klein 4B, Apache 2.0).

ComfyUI 를 127.0.0.1:8188 에 켜 둔 뒤:
  python scripts/tarot-images.py gen 0 1 19            # 원본 PNG 를 ComfyUI/output/saju_tarot 에 생성
  python scripts/tarot-images.py gen 3 --seed 7        # 마음에 안 드는 카드만 다른 씨앗으로 다시
  python scripts/tarot-images.py export                # PICKED 씨앗 그림을 public/tarot/NN.webp 로 (Pillow 필요)
"""
import json
import sys
import time
import urllib.request
from pathlib import Path

API = 'http://127.0.0.1:8188'
OUTPUT = Path('D:/AI-Tools/ComfyUI_windows_portable/ComfyUI/output/saju_tarot')
TARGET = Path(__file__).resolve().parent.parent / 'public' / 'tarot'
# 눈으로 골라 앱에 넣은 씨앗 (적지 않은 카드는 2)
PICKED = {10: 3, 12: 3, 16: 4, 18: 4}
STYLE = (
    'Lavish golden fantasy painting that fills the whole canvas edge to edge, deep midnight blue starry sky, '
    'luxurious gold details on clothing and ornaments, radiant divine light, rich jewel tones, intricate, highly detailed, '
    'one centered subject, dramatic and majestic. The picture is pure artwork with plain scenery up to every edge, '
    'completely without any writing, symbols of writing, or frame.'
)
# 카드 번호(0~21) 순서: 메이저 아르카나
SCENES = [
    'a carefree young traveler in embroidered robes stepping near a cliff edge, white dog at their feet, rising sun',
    'a magician raising a glowing wand, a table with a cup, sword and golden coin, infinity of light above',
    'a serene high priestess seated between a black pillar and a white pillar, crescent moon at her feet, veil',
    'a radiant empress on a throne in a blooming golden wheat garden, crown of stars',
    'a mighty bearded emperor on a stone throne with ram heads, red and gold armor, mountains behind',
    'a wise hierophant in golden vestments raising a hand in blessing, two keys, cathedral arches',
    'two lovers holding hands beneath a great winged angel and a blazing sun, rose garden',
    'a triumphant armored hero riding a golden chariot pulled by a black sphinx and a white sphinx',
    'a calm woman in white gently closing the jaws of a majestic golden lion, flowers',
    'an old hooded hermit on a snowy peak holding a glowing lantern with a six pointed star',
    'a giant golden wheel with eight plain spokes, smooth rim decorated only with gemstones and scrollwork, floating in clouds with small golden birds',
    'a regal figure of justice holding balanced golden scales and an upright sword, red robe',
    'a peaceful young man hanging upside down, one ankle clearly tied with a rope to a thick tree branch, the other leg bent, hands behind his back, golden halo around his head',
    'a skeletal knight in black ornate armor on a white horse carrying a banner with a white rose, dawn horizon',
    'a winged angel pouring glowing water between two golden chalices, one foot in a pond, irises',
    'a horned winged devil seated on a black pedestal, loose golden chains, embers, dark red glow',
    'an empty tall stone castle tower on a rocky crag struck by a huge golden lightning bolt, flames bursting from its windows, a golden crown knocked off the top, stormy sky, no people, no statues',
    'a graceful maiden pouring water from two jars into a lake under one huge eight pointed star and seven small stars',
    'animals only landscape: a huge glowing moon, one wolf on the left and one dog on the right howling at it, two distant towers, a small crayfish crawling out of a pond in the foreground, no people',
    'a joyful child riding one single white horse seen from the side, under an enormous radiant golden sun, sunflowers, red banner',
    'an angel blowing a golden trumpet from the clouds, people rising with open arms below',
    'a dancing figure with flowing ribbon inside a great laurel wreath, an angel, eagle, bull and lion in the four corners',
]


def workflow(card: int, seed: int) -> dict:
    return {
        'unet': {'class_type': 'UNETLoader', 'inputs': {'unet_name': 'flux-2-klein-4b.safetensors', 'weight_dtype': 'default'}},
        'clip': {'class_type': 'CLIPLoader', 'inputs': {'clip_name': 'qwen_3_4b.safetensors', 'type': 'flux2'}},
        'vae': {'class_type': 'VAELoader', 'inputs': {'vae_name': 'flux2-vae.safetensors'}},
        'pos': {'class_type': 'CLIPTextEncode', 'inputs': {'clip': ['clip', 0], 'text': f'{SCENES[card]}. {STYLE}'}},
        'neg': {'class_type': 'ConditioningZeroOut', 'inputs': {'conditioning': ['pos', 0]}},
        'guide': {'class_type': 'CFGGuider', 'inputs': {'model': ['unet', 0], 'positive': ['pos', 0], 'negative': ['neg', 0], 'cfg': 1}},
        'latent': {'class_type': 'EmptyFlux2LatentImage', 'inputs': {'width': 640, 'height': 1024, 'batch_size': 1}},
        'sigmas': {'class_type': 'Flux2Scheduler', 'inputs': {'steps': 4, 'width': 640, 'height': 1024}},
        'sampler': {'class_type': 'KSamplerSelect', 'inputs': {'sampler_name': 'euler'}},
        'noise': {'class_type': 'RandomNoise', 'inputs': {'noise_seed': seed}},
        'sample': {'class_type': 'SamplerCustomAdvanced', 'inputs': {'noise': ['noise', 0], 'guider': ['guide', 0], 'sampler': ['sampler', 0], 'sigmas': ['sigmas', 0], 'latent_image': ['latent', 0]}},
        'decode': {'class_type': 'VAEDecode', 'inputs': {'samples': ['sample', 0], 'vae': ['vae', 0]}},
        'save': {'class_type': 'SaveImage', 'inputs': {'images': ['decode', 0], 'filename_prefix': f'saju_tarot/c{card:02d}_s{seed}'}},
    }


def call(path: str, body: dict | None = None) -> dict:
    data = json.dumps(body).encode() if body is not None else None
    with urllib.request.urlopen(urllib.request.Request(API + path, data=data, headers={'Content-Type': 'application/json'}), timeout=30) as r:
        return json.load(r)


def generate(cards: list[int], seed: int) -> None:
    for card in cards:
        pid = call('/prompt', {'prompt': workflow(card, seed)})['prompt_id']
        while True:
            done = call(f'/history/{pid}').get(pid)
            if done:
                break
            time.sleep(1)
        if done['status']['status_str'] != 'success':
            raise SystemExit(f'카드 {card} 실패: {done["status"]}')
        print(card, done['outputs']['save']['images'][0]['filename'], flush=True)


def export() -> None:
    from PIL import Image

    TARGET.mkdir(parents=True, exist_ok=True)
    for card in range(22):
        source = sorted(OUTPUT.glob(f'c{card:02d}_s{PICKED.get(card, 2)}_*.png'))[-1]
        Image.open(source).convert('RGB').resize((400, 640), Image.LANCZOS).save(TARGET / f'{card:02d}.webp', quality=80)
    print('저장', TARGET)


if __name__ == '__main__':
    args = sys.argv[1:]
    seed = 1
    if '--seed' in args:
        i = args.index('--seed')
        seed = int(args[i + 1])
        del args[i:i + 2]
    if args == ['export']:
        export()
        raise SystemExit
    if not args or args[0] != 'gen':
        raise SystemExit(__doc__)
    generate([int(a) for a in args[1:]] or list(range(22)), seed)
