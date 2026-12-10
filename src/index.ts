import { LiteInspectorToken, ShowInspector } from '@babylonjs/inspector/lite'
import { Game } from './game'

const game = await new Game().start()

let inspector: LiteInspectorToken | null = null
document.addEventListener('keydown', e => {
    if(e.key == 'i' && inspector) inspector.dispose()
    else if(e.key == 'i') inspector = ShowInspector(game.device.engine)
})
