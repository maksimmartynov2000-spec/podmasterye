#!/usr/bin/env python3
"""Озвучивает разговоры: реплики из TALKS → golos/<разговор>-<хэш>.m4a и список в index.html (<script id="voices">).
Считает заново только разговоры, где изменились текст, ударения или голос. Ненужные файлы убирает.

Один раз подготовить (в репозиторий не класть, голоса по 60 МБ):
  python3 -m venv ~/piper && ~/piper/bin/pip install piper-tts
  скачать и распаковать irina, dmitri, denis, ruslan в папки с этими именами:
  https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-ru_RU-<имя>-medium.tar.bz2
Запуск:  ~/piper/bin/python tools/golos.py папка-с-голосами
Потом:   python3 tools/stamp.py && node tools/golos.js
"""
import hashlib, json, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from piper import PiperVoice, SynthesisConfig

ROOT = Path(__file__).resolve().parent.parent
OUT, PAGE, HZ, GAP = ROOT / 'golos', ROOT / 'index.html', 24000, .2
# кто: голос, темп (больше — медленнее), высота
CAST = {'n': ('dmitri', 1.12, 1.0), 'b': ('irina', 1.18, .86), 'i': ('denis', 1.02, 1.06), 'g': ('ruslan', 1.12, .88), 's': ('irina', 1.05, 1.04),
        'z': ('dmitri', 1.08, .85), 'u': ('irina', .98, 1.15), 'o': ('ruslan', .98, 1.1), 't': ('denis', .96, 1.22), 'a': ('denis', 1.2, .84), 'p': ('dmitri', 1.12, 1.16), 'h': ('ruslan', 1.2, .97), 'm': ('denis', 1.08, .94), 'w': ('irina', 1.08, .98)}  # m и w — заказчики и прохожие
# ударения, в которых синтез ошибается; сперва выражения, потом слова
A = '\u0301'
STRESS = [(r'с грузом кругом, полдня', "с гру'зом круго'м, полдня'"), (r'сами-то на тот берег', "са'ми-то на тот бе'рег"), (r'кузнецу с того берега', "кузнецу' с того' бе'рега"), (r'оба берега', "о'ба бе'рега"), (r'у берега с берегом', "у бе'рега с бе'регом"), (r'чью-то надежду', "чью'-то наде'жду"), (r'человек серьёзный', "челове'к серьё'зный"), (r'остроту', "остроту'"), (r'даже тому', "да'же тому'"), (r'медяков он стоит', "медяко'в он сто'ит"), (r'Выученный стоит', "Вы'ученный сто'ит"), (r'с утра', "с утра'"), (r'бороды нет', "бороды' нет"), (r'столько не стоит', "столько не сто'ит"), (r'Посмотрите', "Посмотри'те"), (r'паром потечёт', "паро'м потечёт"), (r'Паром дал', "Паро'м дал"), (r'пироги резать', "пироги' резать"), (r'Рога!', "Рога'!"), (r'полы мыть', "полы' мыть"), (r'считал вечера', "считал вечера'"), (r'кругом обошла', "круго'м обошла'"), (r'закрыв глаза', "закры'в глаза'"), (r'вести надо', "вести' на'до"), (r'кругом зима', "круго'м зима'"), (r'на ходу', "на ходу'"), (r'перед ножом', "пе'ред ножо'м"), (r'перед праздником', "пе'ред пра'здником"), (r'из-под льда', "из-под льда'"), (r'на возу', "на возу'"), (r'После воды', "После воды'"), (r'в пыли', "в пыли'"), (r'не маши', "не маши'"), (r'полкотла', "полкотла'"), (r'из доски', "из доски'"), (r'краешку, кругом', "кра'ешку, круго'м"), (r'во все стороны', "во все сто'роны"), (r'большим гони', "больши'м гони'"), (r'большим махал', "больши'м маха'л"), (r'над углями', "над угля'ми"), (r'больной руки', "больной руки'"), (r'по краю', "по кра'ю"), (r'на краю', "на краю'"), (r'на жару', "на жару'"), (r'за ворот\b', "за во'рот"), (r'до вечера', "до ве'чера"), (r'до берега', "до бе'рега"),
          (r'две зимы', "две зимы'"), (r'из земли', "из земли'"), (r'на печи', "на печи'"), (r'на полу', "на полу'"), (r'той стороны', "той стороны'"), (r'обошла колокол кругом', "обошла ко'локол круго'м"),
          (r'в снегу', "в снегу'"), (r'два часа', "два часа'"), (r'от души', "от души'"), (r'не досыпать', "не досы'пать"), (r'на своём веку', "на своём веку'"), (r'в нём самом', "в нём само'м"), (r'у самого в голове', "у самого' в голове"), (r'стоит ли', "сто'ит ли"), (r'даже головы', "даже головы'"), (r'без голоса', "без го'лоса")]
WORDS = "старости'ха старости'хи старости'хе старости'хой старости'ху заходи'те плачу' заплачу' побегу' сва'тают ого' острогу' И'вор И'вора И'вору О'сип О'сипа Горде'й Горде'я Ве'слав Ве'слава Ве'славу Ве'славом выка'тывает ко'локола мою' моя' обруба'й пойму' пото'м портовы'х руды' реки' ско'вороды со'рок уже' неру'бленых берегу' по-мо'ему портовы'е дожи'ли выходи'ли хо'дите поднялся' сгреба'й по'греба тра'вника подпа'лены клади' пла'вите снеголи'ст снеголи'ста снеголи'сту снеголи'стом ска'тывай ска'тывал бего'м по-сво'ему".split()


def accent(t):
    def keep(m, new):  # заглавная буква остаётся заглавной
        return (m.group(0)[0] + new[1:]).replace("'", A)
    for rx, new in STRESS:
        t = re.sub(r'(?<![а-яё])' + rx + r'(?![а-яё])', lambda m: keep(m, new), t, flags=re.I)
    for w in WORDS:
        t = re.sub(r'(?<![а-яё])' + w.replace("'", '') + r'(?![а-яё' + A + '])', lambda m: keep(m, w), t, flags=re.I)
    return re.sub('[«»]', '', t)


def key(who, text):  # то же считает Voice в index.html
    h = 0x811c9dc5
    for c in who + text:
        h = ((h ^ ord(c)) * 0x01000193) & 0xffffffff
    s = ''
    while h:
        h, d = divmod(h, 36); s = '0123456789abcdefghijklmnopqrstuvwxyz'[d] + s
    return s


def ff(args, data):
    return subprocess.run(['ffmpeg', '-v', 'error', *args], input=data, stdout=subprocess.PIPE, check=True).stdout


def speak(voice, text, tempo, pitch):
    raw = np.concatenate([c.audio_float_array for c in voice.synthesize(text, SynthesisConfig(length_scale=tempo * pitch, noise_scale=.6, noise_w_scale=.8))]).astype('<f4')
    x = np.frombuffer(ff(['-f', 'f32le', '-ar', str(int(22050 * pitch)), '-ac', '1', '-i', '-', '-ar', str(HZ), '-f', 'f32le', '-'], raw.tobytes()), '<f4').copy()
    on = np.where(np.abs(x) > .012)[0]
    x = x[max(0, on[0] - HZ // 25):on[-1] + HZ // 10]
    loud = np.sqrt(np.mean(x[np.abs(x) > .02] ** 2))  # одна громкость у всех
    return np.tanh(x * (.13 / loud) / .8) * .8


def main():
    home = Path(sys.argv[1]); talks = json.loads(subprocess.run(['node', str(ROOT / 'tools/golos.js'), '--lines'], stdout=subprocess.PIPE, check=True).stdout)
    page = PAGE.read_text(encoding='utf-8'); rx = re.compile(r'(<script type="application/json" id="voices">)(.*?)(</script>)', re.S)
    old = json.loads(rx.search(page).group(2) or '{}'); new, todo = {}, []
    for t, lines in talks.items():
        lines = list(dict.fromkeys(map(tuple, lines)))
        h = hashlib.sha1(json.dumps([[w, accent(x), CAST[w]] for w, x in lines], ensure_ascii=False).encode()).hexdigest()[:8]; f = f'golos/{t}-{h}.m4a'
        if (old.get(t) or {}).get('f') == f and (ROOT / f).is_file(): new[t] = old[t]
        else: todo.append((t, lines, f))
    voices = {n: PiperVoice.load(next((home / n).glob('*.onnx'))) for n in {CAST[w][0] for _, l, _ in todo for w, _ in l}}
    OUT.mkdir(exist_ok=True)

    def make(job):
        t, lines, f = job; parts, at, m = [np.zeros(int(HZ * GAP))], GAP, {}
        for w, x in lines:
            n, tempo, pitch = CAST[w]; a = speak(voices[n], accent(x), tempo, pitch); m[key(w, x)] = [round(at, 2), round(len(a) / HZ, 2)]
            parts += [a, np.zeros(int(HZ * GAP))]; at += len(a) / HZ + GAP
        ff(['-f', 'f32le', '-ar', str(HZ), '-ac', '1', '-i', '-', '-c:a', 'aac', '-b:a', '28k', '-movflags', '+faststart', '-y', str(ROOT / f)], np.concatenate(parts).astype('<f4').tobytes()); return t, {'f': f, 't': m}, at
    with ThreadPoolExecutor(4) as ex:
        for t, v, s in ex.map(make, todo): new[t] = v; print(f'{t}: {s:.0f} с')
    new = {t: new[t] for t in talks}
    PAGE.write_text(rx.sub(lambda m: m.group(1) + json.dumps(new, separators=(',', ':')) + m.group(3), page), encoding='utf-8')
    used = {v['f'] for v in new.values()}
    for p in OUT.glob('*.m4a'):
        if f'golos/{p.name}' not in used: p.unlink()
    print(f'озвучено заново: {len(todo)}, всего {len(new)}, {sum(p.stat().st_size for p in OUT.glob("*.m4a")) / 1e6:.1f} МБ')


main()
