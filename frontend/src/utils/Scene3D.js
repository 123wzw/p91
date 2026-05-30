import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

export class Scene3D {
  constructor(container) {
    this.container = container
    this.devices = new Map()
    this.deviceMeshes = []
    this.raycaster = new THREE.Raycaster()
    this.mouse = new THREE.Vector2()
    this.hoveredDevice = null
    this.selectedDevice = null
    this.animationId = null
    this.faultDevices = new Map()
    this.faultLights = new Map()

    this.onDeviceHover = null
    this.onDeviceLeave = null
    this.onDeviceClick = null
    this.onFaultDetected = null

    this.init()
  }

  init() {
    const width = this.container.clientWidth
    const height = this.container.clientHeight

    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color(0x0a0a1a)
    this.scene.fog = new THREE.Fog(0x0a0a1a, 30, 80)

    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 1000)
    this.camera.position.set(25, 20, 25)

    this.renderer = new THREE.WebGLRenderer({ antialias: true })
    this.renderer.setSize(width, height)
    this.renderer.setPixelRatio(window.devicePixelRatio)
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.container.appendChild(this.renderer.domElement)

    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.05
    this.controls.minDistance = 10
    this.controls.maxDistance = 60
    this.controls.maxPolarAngle = Math.PI / 2.1

    this.setupLighting()
    this.createFloor()
    this.createGrid()
    this.setupEventListeners()
  }

  setupLighting() {
    const ambientLight = new THREE.AmbientLight(0x404060, 0.5)
    this.scene.add(ambientLight)

    const mainLight = new THREE.DirectionalLight(0xffffff, 0.8)
    mainLight.position.set(20, 30, 20)
    mainLight.castShadow = true
    mainLight.shadow.mapSize.width = 2048
    mainLight.shadow.mapSize.height = 2048
    mainLight.shadow.camera.near = 0.5
    mainLight.shadow.camera.far = 100
    mainLight.shadow.camera.left = -30
    mainLight.shadow.camera.right = 30
    mainLight.shadow.camera.top = 30
    mainLight.shadow.camera.bottom = -30
    this.scene.add(mainLight)

    const fillLight = new THREE.DirectionalLight(0x4080ff, 0.3)
    fillLight.position.set(-20, 15, -20)
    this.scene.add(fillLight)

    const pointLight1 = new THREE.PointLight(0x00ffff, 0.5, 30)
    pointLight1.position.set(0, 10, 0)
    this.scene.add(pointLight1)
  }

  createFloor() {
    const floorGeometry = new THREE.PlaneGeometry(60, 60)
    const floorMaterial = new THREE.MeshStandardMaterial({
      color: 0x1a1a2e,
      roughness: 0.8,
      metalness: 0.2
    })
    const floor = new THREE.Mesh(floorGeometry, floorMaterial)
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    this.scene.add(floor)

    const lineMaterial = new THREE.LineBasicMaterial({ color: 0x334466, transparent: true, opacity: 0.5 })
    for (let i = -30; i <= 30; i += 5) {
      const lineX = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(i, 0.01, -30),
          new THREE.Vector3(i, 0.01, 30)
        ]),
        lineMaterial
      )
      const lineZ = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(-30, 0.01, i),
          new THREE.Vector3(30, 0.01, i)
        ]),
        lineMaterial
      )
      this.scene.add(lineX)
      this.scene.add(lineZ)
    }
  }

  createGrid() {
    const gridHelper = new THREE.GridHelper(60, 12, 0x223355, 0x1a1a30)
    this.scene.add(gridHelper)
  }

  createDevices(devicesData) {
    devicesData.forEach(device => {
      this.createDevice(device)
    })
  }

  createDevice(device) {
    const group = new THREE.Group()
    group.position.set(device.position_x, device.position_y, device.position_z)
    group.userData = {
      deviceId: device.id,
      deviceName: device.name,
      deviceType: device.type,
      speed: 0,
      temperature: 0,
      vibration: 0,
      status: 'idle',
      baseY: device.position_y,
      baseX: device.position_x,
      baseZ: device.position_z,
      hasFault: false,
      faultLevel: 'normal'
    }

    switch (device.type) {
      case 'cnc':
        this.createCNCMachine(group)
        break
      case 'robot':
        this.createRobotArm(group)
        break
      case 'conveyor':
        this.createConveyor(group)
        break
      case 'compressor':
        this.createCompressor(group)
        break
      case 'welding':
        this.createWeldingRobot(group)
        break
      case 'inspection':
        this.createInspectionStation(group)
        break
      default:
        this.createDefaultDevice(group)
    }

    this.createStatusLight(group)

    group.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true
        child.receiveShadow = true
      }
    })

    this.scene.add(group)
    this.devices.set(device.id, group)
    this.deviceMeshes.push(group)
  }

  createCNCMachine(group) {
    const baseGeometry = new THREE.BoxGeometry(3, 0.5, 2)
    const baseMaterial = new THREE.MeshStandardMaterial({ color: 0x3a3a5a, metalness: 0.7, roughness: 0.3 })
    const base = new THREE.Mesh(baseGeometry, baseMaterial)
    base.position.y = 0.25
    group.add(base)

    const bodyGeometry = new THREE.BoxGeometry(2.8, 2.5, 1.8)
    const bodyMaterial = new THREE.MeshStandardMaterial({ color: 0x4a4a6a, metalness: 0.6, roughness: 0.4 })
    const body = new THREE.Mesh(bodyGeometry, bodyMaterial)
    body.position.y = 1.75
    group.add(body)

    const windowGeometry = new THREE.BoxGeometry(2, 1.5, 0.1)
    const windowMaterial = new THREE.MeshStandardMaterial({ 
      color: 0x88ccff, 
      transparent: true, 
      opacity: 0.3,
      metalness: 0.9,
      roughness: 0.1
    })
    const window = new THREE.Mesh(windowGeometry, windowMaterial)
    window.position.set(0, 2, 0.95)
    group.add(window)

    const spindleGeometry = new THREE.CylinderGeometry(0.15, 0.15, 1, 16)
    const spindleMaterial = new THREE.MeshStandardMaterial({ color: 0x666688, metalness: 0.9, roughness: 0.2 })
    const spindle = new THREE.Mesh(spindleGeometry, spindleMaterial)
    spindle.rotation.x = Math.PI / 2
    spindle.position.set(0, 2, 0.5)
    group.add(spindle)
  }

  createRobotArm(group) {
    const baseGeometry = new THREE.CylinderGeometry(1, 1.2, 0.5, 32)
    const baseMaterial = new THREE.MeshStandardMaterial({ color: 0xff6600, metalness: 0.7, roughness: 0.3 })
    const base = new THREE.Mesh(baseGeometry, baseMaterial)
    base.position.y = 0.25
    group.add(base)

    const arm1Geometry = new THREE.BoxGeometry(0.4, 2, 0.4)
    const armMaterial = new THREE.MeshStandardMaterial({ color: 0xff8800, metalness: 0.6, roughness: 0.4 })
    const arm1 = new THREE.Mesh(arm1Geometry, armMaterial)
    arm1.position.y = 1.5
    group.add(arm1)

    const joint1Geometry = new THREE.SphereGeometry(0.35, 16, 16)
    const jointMaterial = new THREE.MeshStandardMaterial({ color: 0xaaaaaa, metalness: 0.9, roughness: 0.2 })
    const joint1 = new THREE.Mesh(joint1Geometry, jointMaterial)
    joint1.position.y = 2.5
    group.add(joint1)

    const arm2Geometry = new THREE.BoxGeometry(0.3, 1.5, 0.3)
    const arm2 = new THREE.Mesh(arm2Geometry, armMaterial)
    arm2.position.set(0.5, 3.2, 0)
    arm2.rotation.z = -Math.PI / 6
    group.add(arm2)

    const effectorGeometry = new THREE.BoxGeometry(0.5, 0.3, 0.5)
    const effector = new THREE.Mesh(effectorGeometry, jointMaterial)
    effector.position.set(1.2, 3.8, 0)
    group.add(effector)
  }

  createConveyor(group) {
    const frameGeometry = new THREE.BoxGeometry(5, 0.3, 1.5)
    const frameMaterial = new THREE.MeshStandardMaterial({ color: 0x555577, metalness: 0.7, roughness: 0.3 })
    const frame = new THREE.Mesh(frameGeometry, frameMaterial)
    frame.position.y = 0.5
    group.add(frame)

    const beltGeometry = new THREE.BoxGeometry(4.8, 0.1, 1.2)
    const beltMaterial = new THREE.MeshStandardMaterial({ color: 0x333344, roughness: 0.8 })
    const belt = new THREE.Mesh(beltGeometry, beltMaterial)
    belt.position.y = 0.7
    group.add(belt)

    const legGeometry = new THREE.BoxGeometry(0.2, 0.7, 0.2)
    const legMaterial = new THREE.MeshStandardMaterial({ color: 0x444466, metalness: 0.6, roughness: 0.4 })
    const positions = [[-2.3, -0.7], [-2.3, 0.7], [2.3, -0.7], [2.3, 0.7]]
    positions.forEach(([x, z]) => {
      const leg = new THREE.Mesh(legGeometry, legMaterial)
      leg.position.set(x, 0, z)
      group.add(leg)
    })
  }

  createCompressor(group) {
    const tankGeometry = new THREE.CylinderGeometry(1, 1, 2.5, 32)
    const tankMaterial = new THREE.MeshStandardMaterial({ color: 0x2288dd, metalness: 0.7, roughness: 0.3 })
    const tank = new THREE.Mesh(tankGeometry, tankMaterial)
    tank.rotation.z = Math.PI / 2
    tank.position.set(0, 1, 0)
    group.add(tank)

    const motorGeometry = new THREE.BoxGeometry(1.2, 1, 1.2)
    const motorMaterial = new THREE.MeshStandardMaterial({ color: 0x444466, metalness: 0.8, roughness: 0.2 })
    const motor = new THREE.Mesh(motorGeometry, motorMaterial)
    motor.position.set(0, 0.5, 1.5)
    group.add(motor)

    const pipeGeometry = new THREE.CylinderGeometry(0.1, 0.1, 1.5, 8)
    const pipeMaterial = new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.9, roughness: 0.1 })
    const pipe = new THREE.Mesh(pipeGeometry, pipeMaterial)
    pipe.rotation.x = Math.PI / 2
    pipe.position.set(0, 1, 0.8)
    group.add(pipe)
  }

  createWeldingRobot(group) {
    const baseGeometry = new THREE.CylinderGeometry(0.8, 1, 0.4, 32)
    const baseMaterial = new THREE.MeshStandardMaterial({ color: 0xcc3333, metalness: 0.7, roughness: 0.3 })
    const base = new THREE.Mesh(baseGeometry, baseMaterial)
    base.position.y = 0.2
    group.add(base)

    const armGeometry = new THREE.BoxGeometry(0.3, 1.8, 0.3)
    const armMaterial = new THREE.MeshStandardMaterial({ color: 0xdd4444, metalness: 0.6, roughness: 0.4 })
    const arm = new THREE.Mesh(armGeometry, armMaterial)
    arm.position.set(0, 1.3, 0)
    group.add(arm)

    const torchGeometry = new THREE.ConeGeometry(0.15, 0.6, 8)
    const torchMaterial = new THREE.MeshStandardMaterial({ color: 0xffaa00, metalness: 0.9, roughness: 0.2 })
    const torch = new THREE.Mesh(torchGeometry, torchMaterial)
    torch.rotation.z = Math.PI / 4
    torch.position.set(0.6, 2.2, 0)
    group.add(torch)
  }

  createInspectionStation(group) {
    const tableGeometry = new THREE.BoxGeometry(2.5, 0.8, 2)
    const tableMaterial = new THREE.MeshStandardMaterial({ color: 0x3366aa, metalness: 0.5, roughness: 0.5 })
    const table = new THREE.Mesh(tableGeometry, tableMaterial)
    table.position.y = 0.4
    group.add(table)

    const scannerGeometry = new THREE.BoxGeometry(1.5, 0.3, 0.3)
    const scannerMaterial = new THREE.MeshStandardMaterial({ color: 0x00ff88, emissive: 0x00ff88, emissiveIntensity: 0.3 })
    const scanner = new THREE.Mesh(scannerGeometry, scannerMaterial)
    scanner.position.y = 1.4
    group.add(scanner)

    const poleGeometry = new THREE.BoxGeometry(0.1, 0.8, 0.1)
    const poleMaterial = new THREE.MeshStandardMaterial({ color: 0x666688, metalness: 0.8, roughness: 0.2 })
    const pole1 = new THREE.Mesh(poleGeometry, poleMaterial)
    pole1.position.set(-0.7, 1, 0)
    const pole2 = new THREE.Mesh(poleGeometry, poleMaterial)
    pole2.position.set(0.7, 1, 0)
    group.add(pole1, pole2)
  }

  createDefaultDevice(group) {
    const geometry = new THREE.BoxGeometry(2, 2, 2)
    const material = new THREE.MeshStandardMaterial({ color: 0x666688, metalness: 0.5, roughness: 0.5 })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.y = 1
    group.add(mesh)
  }

  createStatusLight(group) {
    const lightGeometry = new THREE.SphereGeometry(0.15, 16, 16)
    const lightMaterial = new THREE.MeshBasicMaterial({ color: 0x666666 })
    const light = new THREE.Mesh(lightGeometry, lightMaterial)
    light.position.set(0, 3, 0)
    light.userData.isStatusLight = true
    group.add(light)
  }

  createFaultHalo(deviceId, position) {
    const haloGeometry = new THREE.RingGeometry(1.5, 2, 32)
    const haloMaterial = new THREE.MeshBasicMaterial({
      color: 0xff0000,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide
    })
    const halo = new THREE.Mesh(haloGeometry, haloMaterial)
    halo.rotation.x = -Math.PI / 2
    halo.position.set(position.x, position.y + 0.05, position.z)
    halo.userData.deviceId = deviceId
    halo.userData.isFaultHalo = true
    halo.visible = false
    this.scene.add(halo)
    this.faultLights.set(deviceId, halo)
    return halo
  }

  setDeviceFault(deviceId, hasFault, faultLevel = 'normal', faultData = null) {
    const device = this.devices.get(deviceId)
    if (!device) return

    device.userData.hasFault = hasFault
    device.userData.faultLevel = faultLevel

    let halo = this.faultLights.get(deviceId)
    if (!halo) {
      halo = this.createFaultHalo(deviceId, device.position)
    }

    if (hasFault) {
      halo.visible = true
      if (faultLevel === 'critical') {
        halo.material.color.setHex(0xff0000)
      } else {
        halo.material.color.setHex(0xffaa00)
      }
      
      if (this.onFaultDetected && !this.faultDevices.has(deviceId)) {
        this.onFaultDetected(deviceId, device.userData.deviceName, faultData)
      }
      
      this.faultDevices.set(deviceId, { level: faultLevel, data: faultData })
    } else {
      halo.visible = false
      halo.material.opacity = 0
      this.faultDevices.delete(deviceId)
    }
  }

  updateDeviceMetrics(metricsData, isSeek = false) {
    const updatedDevices = []
    
    metricsData.forEach(data => {
      const deviceId = data.device_id || data.deviceId
      const device = this.devices.get(deviceId)
      if (device) {
        const statusChanged = device.userData.status !== data.status
        const needsUpdate = isSeek || statusChanged || 
          Math.abs(device.userData.speed - data.speed) > 50 ||
          Math.abs(device.userData.temperature - data.temperature) > 2 ||
          Math.abs(device.userData.vibration - data.vibration) > 0.5

        if (needsUpdate) {
          device.userData.speed = data.speed
          device.userData.temperature = data.temperature
          device.userData.vibration = data.vibration
          device.userData.status = data.status
          updatedDevices.push(device)
        }
      }
    })

    if (updatedDevices.length > 0) {
      this.batchUpdateAppearance(updatedDevices)
    }
  }

  batchUpdateAppearance(devices) {
    devices.forEach(device => {
      this.updateDeviceAppearance(device)
    })
  }

  updateDeviceAppearance(device) {
    const statusLight = device.children.find(child => child.userData.isStatusLight)
    if (statusLight) {
      const colors = {
        running: 0x00ff00,
        warning: 0xffaa00,
        error: 0xff0000,
        idle: 0x666666,
        maintenance: 0x00aaff
      }
      const targetColor = colors[device.userData.status] || 0x666666
      statusLight.material.color.lerp(new THREE.Color(targetColor), 0.3)
    }
  }

  setupEventListeners() {
    this.renderer.domElement.addEventListener('mousemove', (event) => this.onMouseMove(event))
    this.renderer.domElement.addEventListener('click', (event) => this.onClick(event))
    window.addEventListener('resize', () => this.onWindowResize())
  }

  onMouseMove(event) {
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1

    this.raycaster.setFromCamera(this.mouse, this.camera)
    const intersects = this.raycaster.intersectObjects(this.deviceMeshes, true)

    if (intersects.length > 0) {
      let deviceGroup = intersects[0].object
      while (deviceGroup.parent && !deviceGroup.userData.deviceId) {
        deviceGroup = deviceGroup.parent
      }
      
      if (deviceGroup.userData.deviceId && deviceGroup !== this.hoveredDevice) {
        this.hoveredDevice = deviceGroup
        this.renderer.domElement.style.cursor = 'pointer'
        
        if (this.onDeviceHover) {
          this.onDeviceHover({
            deviceId: deviceGroup.userData.deviceId,
            deviceName: deviceGroup.userData.deviceName,
            speed: deviceGroup.userData.speed,
            temperature: deviceGroup.userData.temperature,
            vibration: deviceGroup.userData.vibration,
            x: event.clientX,
            y: event.clientY
          })
        }
      }
    } else if (this.hoveredDevice) {
      this.hoveredDevice = null
      this.renderer.domElement.style.cursor = 'default'
      
      if (this.onDeviceLeave) {
        this.onDeviceLeave()
      }
    }

    if (this.hoveredDevice && this.onDeviceHover) {
      const tooltip = document.querySelector('.tooltip')
      if (tooltip) {
        tooltip.style.left = `${event.clientX + 15}px`
        tooltip.style.top = `${event.clientY + 15}px`
      }
    }
  }

  onClick(event) {
    if (this.hoveredDevice && this.onDeviceClick) {
      this.selectedDevice = this.hoveredDevice
      this.onDeviceClick({
        deviceId: this.hoveredDevice.userData.deviceId,
        deviceName: this.hoveredDevice.userData.deviceName
      })
    }
  }

  onWindowResize() {
    const width = this.container.clientWidth
    const height = this.container.clientHeight
    
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height)
  }

  animate() {
    this.animationId = requestAnimationFrame(() => this.animate())
    
    const time = Date.now() * 0.001
    this.deviceMeshes.forEach(device => {
      const status = device.userData.status
      if (status === 'running' || status === 'warning') {
        device.rotation.y = Math.sin(time * 0.5 + device.userData.deviceId) * 0.1
      }
      
      if (status === 'warning') {
        device.position.y = device.userData.baseY + Math.sin(time * 10) * 0.02
      }
    })

    this.faultLights.forEach((halo, deviceId) => {
      if (halo.visible) {
        const faultInfo = this.faultDevices.get(deviceId)
        const pulseSpeed = faultInfo?.level === 'critical' ? 8 : 4
        halo.material.opacity = (Math.sin(time * pulseSpeed) + 1) * 0.3 + 0.1
        
        const scale = 1 + Math.sin(time * 2) * 0.1
        halo.scale.set(scale, scale, scale)
      }
    })

    this.controls.update()
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId)
    }
    
    this.renderer.dispose()
    this.container.removeChild(this.renderer.domElement)
    
    window.removeEventListener('resize', () => this.onWindowResize())
  }
}
