"""Check phone layout geometry with Playwright; no runtime dependency for the app.

Start the static server first. Optionally use --cdp for an existing browser.
This is a layout regression check, not an assessment of artwork or audio quality.
"""
import argparse
import asyncio
import json

from playwright.async_api import async_playwright


SIZES = [(1440, 900), (1280, 720), (768, 1024), (390, 844), (360, 640),
         (320, 568), (667, 375), (844, 390), (480, 320), (568, 320),
         (375, 510), (375, 480), (320, 460), (375, 599), (375, 600)]

MEASURE = """() => {
  const visible = e => e.getBoundingClientRect().width > 0 &&
    e.getBoundingClientRect().height > 0 && getComputedStyle(e).visibility !== 'hidden';
  const name = e => e.id || e.className || e.tagName;
  const errors = [];
  // Include the dock: checking only stage children misses an offscreen dock.
  // An open Tirukan dialog is modal, so only its own controls must be reachable.
  const scope = document.querySelector('.echo-sheet') || document;
  for (const e of [...scope.querySelectorAll('button,select')].filter(visible)) {
    const r = e.getBoundingClientRect();
    if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)
      errors.push({type: 'offscreen', element: name(e)});
    if (e.scrollHeight > e.clientHeight + 5 || e.scrollWidth > e.clientWidth + 5)
      errors.push({type: 'clipped control', element: name(e)});
    if (e.tagName === 'BUTTON' && !e.disabled &&
        !e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)))
      errors.push({type: 'covered hit target', element: name(e)});
  }
  for (const e of document.querySelectorAll('.stage-island,.exam-island,.lab-board,.lab-choice,.reader-arab,.reader-meaning,.echo-card,.echo-game'))
    if (e.scrollHeight > e.clientHeight + 5 || e.scrollWidth > e.clientWidth + 5)
      errors.push({type: 'clipped panel', element: name(e)});
  if (document.documentElement.scrollHeight > innerHeight + 1 ||
      document.documentElement.scrollWidth > innerWidth + 1)
    errors.push({type: 'document overflow'});
  for (const panel of document.querySelectorAll('.lab-board,.quran-page')) {
    const content = [...panel.children].filter(e => visible(e) && !e.classList.contains('ayah-ornament') && !e.classList.contains('scrap-fx'));
    for (let i=0; i<content.length; i++) {
      const a = content[i].getBoundingClientRect();
      for (const other of content.slice(i+1)) {
        const b = other.getBoundingClientRect();
        if (Math.min(a.right,b.right)-Math.max(a.left,b.left)>2 &&
            Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2)
          errors.push({type:'overlapping reading content',elements:[name(content[i]),name(other)]});
      }
    }
  }
  const elements = [...document.querySelectorAll(
    '.map-destination,.world-race-link,.continue-ticket,.raqi-companion>img,' +
    '#welcomeReplay,.world-welcome h1,.bottom-nav,.adventure-header')].filter(visible);
  for (let i = 0; i < elements.length; i++) {
    const a = elements[i].getBoundingClientRect();
    for (const other of elements.slice(i + 1)) {
      const b = other.getBoundingClientRect();
      if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2)
        errors.push({type: 'overlap', elements: [name(elements[i]), name(other)]});
    }
  }
  if (innerWidth < 700 && innerHeight > innerWidth) {
    for (const e of document.querySelectorAll('.destination-label strong,.world-race-link strong'))
      if (parseFloat(getComputedStyle(e).fontSize) < 17)
        errors.push({type: 'small destination title', element: name(e)});
    for (const e of document.querySelectorAll('.bn-label'))
      if (parseFloat(getComputedStyle(e).fontSize) < 12)
        errors.push({type: 'small dock label', element: name(e)});
  }
  return errors;
}"""


async def main(args):
    failures = []
    async with async_playwright() as p:
        browser = (await p.chromium.connect_over_cdp(args.cdp) if args.cdp
                   else await p.chromium.launch())
        context = await browser.new_context()
        await context.add_init_script("""
          localStorage.setItem('iqro-ceria-music', 'off');
          sessionStorage.setItem('iqroqu-intro-seen-v2', '1');
        """)
        page = await context.new_page()
        page.on('pageerror', lambda error: failures.append({'runtime': str(error)}))
        await page.goto(args.url)
        await page.wait_for_function('window.__iqroqu')
        await page.evaluate('document.fonts.ready')
        await page.add_style_tag(content='*,*::before,*::after {animation:none!important;transition:none!important}')
        views = {
            'world': 'state.view="dashboard";render()',
            'trail': 'state.category="iqro";state.view="category-home";render()',
            'exams-3-5': 'saveAge("3-5");state.view="exams";render()',
            'exams-6-8': 'saveAge("6-8");state.view="exams";render()',
            'exams-9-12': 'saveAge("9-12");state.view="exams";render()',
            'settings-sound': 'pages.settings=0;state.view="pengaturan";render()',
            'settings-reset': 'pages.settings=1;state.view="pengaturan";render()',
            'practice-topics': 'state.category="latihan";state.view="category-home";render()',
            'practice-sequence': 'openModule("latihan","rangkaian-u")',
            'quran-library': 'pages.surahs=999;state.view="quran";render()',
            'quran-long': 'openModule("quran","q98");state.cardIndex=7;render()',
            'quran-meaning': 'openModule("quran","q98");state.cardIndex=7;setReader({translation:true});render()',
            'quran-short-meaning': 'openModule("quran","q103");state.cardIndex=2;setReader({translation:true});render()',
            'lab-vowels': 'state.view="main";startPlayLab("harakat")',
            'lab-different': 'startPlayLab("different")',
            'lab-memory': 'startPlayLab("recall")',
            'lab-hidden': 'startPlayLab("recall");state.lab.reveal=false;render()',
            'lab-feedback': 'startPlayLab("different");answerLab(state.lab.rounds[0].correct)',
            'lab-result': 'startPlayLab("harakat");state.lab.index=5;render()',
            'lesson-echo': 'openModule("latihan","huruf-a")',
            'echo-consent': 'localStorage.removeItem("iqroqu-voice-consent-v1");openModule("latihan","huruf-a");openEchoPanel({text:"بَ",latin:"BA"})',
            'echo-panel': 'giveVoiceConsent();openModule("latihan","huruf-a");openEchoPanel({text:"بَ",latin:"BA"})',
            'echo-ayah': 'openModule("quran","q98");state.cardIndex=7;render();openEchoPanel({text:APP_DATA.quran.modules.find(m=>m.id==="q98").kartu[7].arab})',
            'echo-game': 'state.view="main";startEchoGame()',
            'family-start': 'state.view="family-start";render()',
            'profiles': 'if(!loadFamily().profiles.length){addChild({name:"Muhammad Al Fatih",age:"6-8",avatar:1});addChild({name:"Muhammad Umar",age:"3-5",avatar:0})}state.view="profiles";render()',
            'parent-gate': 'lockParent();state.view="parent";render()',
            'child-form': 'unlockParent();state.view="parent";openChildForm(null,"parent")',
            'parent-area': 'unlockParent();state.view="parent";render()',
            'world-named': 'switchChild(loadFamily().profiles[0].id);state.view="dashboard";render()',
            'echo-game-done': 'startEchoGame();state.echo.stickers=["benar","hampir","ulang","benar","diam"];state.echo.index=5;render()',
            'quran-open': 'openModule("quran","q1")',
        }
        for width, height in SIZES:
            await page.set_viewport_size({'width': width, 'height': height})
            # Let the app's debounced resize redraw finish before measuring.
            await page.wait_for_timeout(250)
            for view, code in views.items():
                await page.evaluate('with(window.__iqroqu){' + code + ';stopMusic();stopSpeech()}')
                errors = await page.evaluate(MEASURE)
                if errors:
                    failures.append({'size': [width, height], 'view': view, 'errors': errors})
                compact = (width < 950 and height > width) or (width >= 480 and height < 480)
                if view == 'world' and compact:
                    tile = page.locator('.map-destination:visible').first
                    before = await tile.bounding_box()
                    await tile.hover()
                    after = await tile.bounding_box()
                    if before is None or after is None:
                        failures.append({'size': [width, height], 'view': view,
                                         'errors': [{'type': 'destination missing before/after hover'}]})
                        continue
                    if any(abs(before[axis] - after[axis]) > 1 for axis in ('x', 'y')):
                        failures.append({'size': [width, height], 'view': view,
                                         'errors': [{'type': 'tile moves away on hover'}]})
                    await page.mouse.move(0, 0)
        await context.close()
        if not args.cdp:
            await browser.close()
    print(json.dumps({'failures': failures}, indent=2))
    return bool(failures)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url', default='http://localhost:4173')
    parser.add_argument('--cdp', help='Optional existing Chromium CDP endpoint')
    raise SystemExit(asyncio.run(main(parser.parse_args())))
