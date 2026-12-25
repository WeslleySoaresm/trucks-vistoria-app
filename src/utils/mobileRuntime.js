import { Capacitor } from '@capacitor/core'
import { Geolocation } from '@capacitor/geolocation'
import { Network } from '@capacitor/network'
import { StatusBar, Style } from '@capacitor/status-bar'

export const isNativeApp = Capacitor.isNativePlatform()

export async function configureNativeApp() {
  if (!isNativeApp) return

  document.documentElement.classList.add('native-app')

  try {
    await StatusBar.setOverlaysWebView({ overlay: false })
    await StatusBar.setStyle({ style: Style.Dark })
    await StatusBar.setBackgroundColor({ color: '#0f172a' })
  } catch (error) {
    console.error('Não foi possível configurar a barra de status nativa.', error)
  }

  try {
    const status = await Network.getStatus()
    window.dispatchEvent(new Event(status.connected ? 'online' : 'offline'))

    await Network.addListener('networkStatusChange', ({ connected }) => {
      window.dispatchEvent(new Event(connected ? 'online' : 'offline'))
    })
  } catch (error) {
    console.error('Não foi possível monitorar a rede nativa.', error)
  }
}

export async function isDeviceOnline() {
  if (!isNativeApp) return navigator.onLine
  const status = await Network.getStatus()
  return status.connected
}

export async function getCurrentLocation() {
  if (!isNativeApp) {
    const position = await new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        timeout: 4000,
        enableHighAccuracy: false
      })
    })

    return `${position.coords.latitude},${position.coords.longitude}`
  }

  const permission = await Geolocation.checkPermissions()
  if (permission.location !== 'granted') {
    const requested = await Geolocation.requestPermissions()
    if (requested.location !== 'granted') {
      throw new Error('Permissão de localização negada')
    }
  }

  const position = await Geolocation.getCurrentPosition({
    timeout: 5000,
    enableHighAccuracy: false
  })

  return `${position.coords.latitude},${position.coords.longitude}`
}
