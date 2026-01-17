import * as THREE from 'three';

// --- CONFIGURAÇÃO INICIAL ---
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x050505, 0.04); // Neblina densa
scene.background = new THREE.Color(0x050505);

const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(0, 1.7, 10); // Altura dos olhos
camera.lookAt(0, 1.7, -20);

// Cria um grupo para a câmera para facilitar a rotação (yaw/pitch)
const cameraGroup = new THREE.Group();
cameraGroup.position.copy(camera.position);
scene.add(cameraGroup);
// Zeramos a posição da câmera pois ela agora é filha do grupo
camera.position.set(0, 0, 0);
cameraGroup.add(camera);

const renderer = new THREE.WebGLRenderer({ antialias: false }); // False melhora performance no mobile
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

// Remove loading e mostra joystick
document.getElementById('loading').style.display = 'none';
document.getElementById('joystick-zone').style.display = 'block';

// --- LUZES ---
const ambientLight = new THREE.AmbientLight(0x111111); // Muito escuro
scene.add(ambientLight);

// Lanterna
const flashLight = new THREE.SpotLight(0xffffff, 3, 25, 0.6, 0.5, 1);
flashLight.position.set(0, 0, 0);
flashLight.target.position.set(0, 0, -5);
camera.add(flashLight);
camera.add(flashLight.target);

// Luz vermelha na vila
const villageLight = new THREE.PointLight(0xff0000, 2, 40);
villageLight.position.set(15, 5, -40);
scene.add(villageLight);

// --- CENÁRIO (MATERIAIS E OBJETOS) ---
const textureLoader = new THREE.TextureLoader();

const groundMat = new THREE.MeshStandardMaterial({ color: 0x080808 });
const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.2 });
const pathMat = new THREE.MeshStandardMaterial({ color: 0x3d2e1e });
const treeMat = new THREE.MeshStandardMaterial({ color: 0x020202 });

// Chão Base
const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), groundMat);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// Estrada Asfalto
const road = new THREE.Mesh(new THREE.PlaneGeometry(8, 300), asphaltMat);
road.rotation.x = -Math.PI / 2;
road.position.y = 0.02;
scene.add(road);

// Carreiro de terra (vai para a direita)
const path = new THREE.Mesh(new THREE.PlaneGeometry(4, 100), pathMat);
path.rotation.x = -Math.PI / 2;
path.rotation.z = -Math.PI / 6; // Diagonal
path.position.set(20, 0.03, -30);
scene.add(path);

// --- ÁRVORES ---
function createTree(x, z) {
    const height = Math.random() * 6 + 5;
    const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.3, 0.6, height, 5),
        treeMat
    );
    trunk.position.set(x, height / 2, z);
    scene.add(trunk);
}

// Gerar floresta aleatória
for (let i = 0; i < 200; i++) {
    const x = (Math.random() - 0.5) * 150;
    const z = (Math.random() - 0.5) * 150;
    
    // Não criar árvores na estrada ou perto do caminho
    if (Math.abs(x) < 6) continue; // Estrada
    if (x > 0 && x < 40 && z < -10 && z > -60) continue; // Caminho
    
    createTree(x, z);
}

// --- VILA (SILHUETAS) ---
const houseGeo = new THREE.BoxGeometry(6, 5, 6);
const houseMat = new THREE.MeshStandardMaterial({ color: 0x050505 });
const house1 = new THREE.Mesh(houseGeo, houseMat);
house1.position.set(35, 2.5, -60);
house1.rotation.y = 0.5;
scene.add(house1);

const house2 = new THREE.Mesh(houseGeo, houseMat);
house2.position.set(25, 2.5, -65);
scene.add(house2);

// --- LÓGICA DE CONTROLE MOBILE ---
let moveForward = 0;
let moveSide = 0;
let rotationY = 0; // Olhar esquerda/direita
const speed = 0.15;
const sensitivity = 0.004;

// 1. JOYSTICK (Movimento)
const joystickZone = document.getElementById('joystick-zone');
const joystickKnob = document.getElementById('joystick-knob');
const joystickCenter = { x: 60, y: 60 }; // Metade de 120px
let touchIdJoystick = null;

joystickZone.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const touch = e.changedTouches[0];
    touchIdJoystick = touch.identifier;
    updateJoystick(touch);
}, { passive: false });

joystickZone.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === touchIdJoystick) {
            updateJoystick(e.changedTouches[i]);
            break;
        }
    }
}, { passive: false });

function endJoystick() {
    touchIdJoystick = null;
    moveForward = 0;
    moveSide = 0;
    joystickKnob.style.transform = `translate(-50%, -50%)`; // Volta pro centro
}

joystickZone.addEventListener('touchend', endJoystick);
joystickZone.addEventListener('touchcancel', endJoystick);

function updateJoystick(touch) {
    const rect = joystickZone.getBoundingClientRect();
    const x = touch.clientX - rect.left;
    const y = touch.clientY - rect.top;

    // Calcular distância do centro
    let deltaX = x - joystickCenter.x;
    let deltaY = y - joystickCenter.y;
    
    // Limitar o movimento da bolinha
    const distance = Math.sqrt(deltaX*deltaX + deltaY*deltaY);
    const maxDist = 35;
    if (distance > maxDist) {
        const angle = Math.atan2(deltaY, deltaX);
        deltaX = Math.cos(angle) * maxDist;
        deltaY = Math.sin(angle) * maxDist;
    }

    // Mover a bolinha visualmente
    joystickKnob.style.transform = `translate(calc(-50% + ${deltaX}px), calc(-50% + ${deltaY}px))`;

    // Definir velocidades (invertemos Y porque pra cima é negativo na tela)
    moveForward = -deltaY / maxDist; 
    moveSide = deltaX / maxDist;
}

// 2. LOOK ZONE (Olhar ao redor)
const lookZone = document.getElementById('look-zone');
let lastTouchX = 0;

lookZone.addEventListener('touchstart', (e) => {
    lastTouchX = e.touches[0].clientX;
}, { passive: true });

lookZone.addEventListener('touchmove', (e) => {
    const touchX = e.touches[0].clientX;
    const deltaX = touchX - lastTouchX;
    
    // Girar o grupo da câmera
    cameraGroup.rotation.y -= deltaX * sensitivity;
    
    lastTouchX = touchX;
}, { passive: true });


// --- LOOP PRINCIPAL ---
function animate() {
    requestAnimationFrame(animate);

    // Aplicar movimento relativo à direção que a câmera está olhando
    if (moveForward !== 0 || moveSide !== 0) {
        // Vetor frente
        const direction = new THREE.Vector3();
        cameraGroup.getWorldDirection(direction);
        direction.y = 0; // Não voar nem entrar no chão
        direction.normalize();

        // Vetor lado
        const side = new THREE.Vector3();
        side.crossVectors(cameraGroup.up, direction).normalize();

        // Mover
        cameraGroup.position.addScaledVector(direction, moveForward * speed);
        cameraGroup.position.addScaledVector(side, -moveSide * speed); // Invertido para corrigir
    }

    // Efeito de "caminhada" (bobbing)
    if (moveForward !== 0 || moveSide !== 0) {
        camera.position.y = Math.sin(Date.now() * 0.015) * 0.05; // Câmera sobe e desce levemente dentro do grupo
    }

    renderer.render(scene, camera);
}

// Redimensionar tela
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();
