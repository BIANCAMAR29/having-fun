// Registers the local GameCenter plugin with the Capacitor bridge.
// Used by CapacitorView.swift once Game Center is switched on (see GAME_CENTER.md).
import UIKit
import Capacitor

class GuayabaViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(GameCenterPlugin())
    }
}
