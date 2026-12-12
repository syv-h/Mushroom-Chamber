import { http, unwrap } from './client'
import type { ChamberConfig, Device, DeviceCommand, Reading } from '@/types'

export const chamberApi = {
  async config() {
    const { data } = await http.get<ChamberConfig>('/chamber/config')
    return data
  },

  async devices() {
    const { data } = await http.get('/devices')
    return unwrap<Device[]>(data)
  },
  async createDevice(name: string) {
    const { data } = await http.post('/devices', { name })
    return unwrap<{ device: Device; deviceKey: string }>(data)
  },
  async deleteDevice(id: number) {
    await http.delete(`/devices/${id}`)
  },

  async latest(deviceId: number) {
    const { data } = await http.get(`/devices/${deviceId}/readings/latest`)
    return unwrap<Reading>(data)
  },
  async history(deviceId: number, hours: number) {
    const { data } = await http.get(`/devices/${deviceId}/readings`, { params: { hours } })
    return unwrap<Reading[]>(data)
  },

  async commands(deviceId: number) {
    const { data } = await http.get(`/devices/${deviceId}/commands`)
    return unwrap<DeviceCommand[]>(data)
  },
  async sendCommand(deviceId: number, command: string) {
    const { data } = await http.post(`/devices/${deviceId}/commands`, { command })
    return unwrap<DeviceCommand>(data)
  },
}
