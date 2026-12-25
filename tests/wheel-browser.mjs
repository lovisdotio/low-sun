// Test facultatif, voir README. Le relais et les deux navigateurs restent en local.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {networkRelay} from '../../sdk/tests/network-relay-fixture.mjs'
import {withControllerTest, waitFor} from '../../sdk/testing/index.mjs'

const sdk = createRequire(new URL('../../sdk/package.json', import.meta.url))
const relay = await networkRelay()
const timeoutMs = 90000
try {
  const qrSVG = await sdk('qrcode').toString(relay.created.joinURL, {type:'svg'})
  await withControllerTest({timeoutMs}, async driver => {
    const page = await driver.openPage('http://127.0.0.1:47341/wheel/', {width:1152, height:760})
    const read = expression => page.evaluate(expression)
    const until = expression => waitFor(()=>read(expression), {timeoutMs, message:expression})
    const click = id => read(`document.getElementById('${id}').click()`)
    await until("!!frames[0].document.querySelector('#title-screen')")
    // Seule la création HTTP est simulée. Les flux WebSocket et le SDK sont réels.
    await read(`(() => {
      window.calls = 0
      window.fetch = async (url, init) => {
        if (url !== 'https://controller.plus/relay/api/rooms' || init.method !== 'POST' ||
            JSON.parse(init.body).maxPlayers !== 1) throw Error('Unexpected request')
        if (++calls === 1) throw TypeError('Offline')
        return Response.json(${JSON.stringify({...relay.created, qrSVG})})
      }
    })()`)
    await click('wheel')
    await click('cancel')
    assert.equal(await read("calls + performance.getEntriesByType('resource').filter(r=>r.name.includes('/sdk/')).length"), 0)
    await click('wheel')
    await click('accept')
    await until("document.querySelector('#accept').textContent === 'Retry'")
    await click('accept')
    await until("!document.querySelector('#invite').hidden && document.querySelector('#invite img').naturalWidth > 0")
    assert.equal(await read('calls'), 2)
    // Décoder l'invitation affichée sans l'enregistrer ni l'imprimer.
    const {data} = await page.send('Page.captureScreenshot', {format:'png'})
    const png = sdk('pngjs').PNG.sync.read(Buffer.from(data,'base64'))
    const url = sdk('jsqr')(new Uint8ClampedArray(png.data), png.width, png.height)?.data
    assert(url === relay.created.joinURL)
    const phone = await driver.openPhone(url, {name:'River', orientation:'landscape', width:932, height:430})
    const {playerId} = await phone.ready()
    const has = id => waitFor(async ()=>(await phone.controls()).some(c=>c.id === id), {timeoutMs, message:id})
    await has('down')
    await phone.tap('down')
    await until("frames[0].document.querySelector('a.selected img').alt === 'Crash Junctions'")
    await phone.tap('start')
    await has('drive')
    // Horloge de capture du jeu pour rejouer le même saut à 120 Hz.
    await read("frames[0].history.replaceState(null,'','?mode=carrefour&cap=1&q=low&voix=0&radio=0')")
    await phone.tap('drive')
    await until('frames[0].__ready && frames[0].niveau.k === 0')
    await has('wheel')
    await phone.tap('face.west')
    await until('frames[0].niveau.introT <= .01')
    await phone.slide('trigger.right',1)
    await until('frames[0].game.wheel.gas > .95')
    await read('frames[0].__seekTake(1050,false)')
    assert(await read('frames[0].game.input.gas === 1 && frames[0].game.world.p.v > 0'))
    await phone.disconnect()
    await until('frames[0].game.wheel.paused')
    const {gas, brake, steer} = await read('frames[0].game.wheel')
    assert.deepEqual([gas,brake,steer], [0,0,0])
    await phone.release()
    assert((await phone.reconnect()).playerId === playerId)
    await has('wheel')
    await phone.slide('trigger.right',1)
    await until('frames[0].game.wheel.gas > .95')
    await read('frames[0].__seekTake(1680,false)')
    assert(await read('frames[0].game.crash.pb.air && frames[0].game.input.gas === 1'))
    await phone.stick(-.78,0)
    await until('frames[0].game.wheel.steer < -.3')
    await read('frames[0].__seekTake(1692,true)')
    assert(await read('frames[0].game.input.steer < -.3 && frames[0].game.crash.pb.air'))
    await phone.release()
    await until('!frames[0].game.wheel.gas && !frames[0].game.wheel.steer')
    await read('frames[0].__seekTake(4800,true)')
    await has('retry')
    const points = await read('frames[0].niveau.res.total')
    assert(points > 0)
    await phone.disconnect()
    await until('frames[0].game.wheel.paused')
    assert((await phone.reconnect()).playerId === playerId)
    await has('retry')
    assert.equal(await read('frames[0].niveau.res.total'), points)
    await phone.tap('retry')
    await until("frames[0].__ready && frames[0].niveau.phase === 'compte'")
    await has('wheel')
    await phone.tap('options')
    await phone.evaluate("document.querySelector('#leave-room').click()")
    await until('!frames[0].game.wheel')
    assert.equal(relay.players.size, 0)
    assert(await read("!localStorage.getItem('pilotage.top') && !localStorage.getItem('pilotage.record')"))
    assert.equal(page.errors().length + phone.errors().length, 0)
    console.log('OK · offline · QR · Rush Hour · roll · reconnect · retry · leave', points)
  })
} finally {
  await relay.close()
}
