# Modix — Probador Virtual 3D & Asesor de Moda IA

Aplicación web **Mobile-First PWA / TWA** (lista para Android) con estética de boutique de lujo, visor 3D interactivo con **Three.js**, editor anatómico en tiempo real, digitalizador de ropa con recorte automático de fondo y asesor de estilismo IA.

## Funcionalidades incluidas

1. **Escenario Principal 3D (`Estudio`)**
   - Avatar articulado con iluminación de estudio (key / fill / rim) y pedestal minimalista.
   - Controles táctiles 360° (arrastrar para rotar, rueda/pinch para hacer zoom).
   - Animaciones naturales: **Espejo**, **Pasarela**, **Perfil** y **360°**.
   - Editor inferior desplegable con controles deslizantes:
     - **Cuerpo:** altura, peso, hombros, cintura, caderas, musculatura y somatotipo (*ectomorfo*, *mesomorfo*, *endomorfo*).
     - **Rostro:** mandíbula, nariz, ojos, postura y expresiones (*neutro*, *sonrisa natural*, *serio editorial*).
     - **Estilo:** selector de tono de piel y corte de cabello (*corto*, *bob*, *largo*, *recogido*).

2. **Mi Armario Virtual (`Armario`)**
   - Subida o captura de foto real desde el celular.
   - **Segmentación automática de fondo** integrada (local con Canvas API y lista para `remove.bg`).
   - Extracción automática del color dominante y previsualización inmediata en el avatar 3D con ajuste según contextura.
   - Incluye 3 prendas editoriales pre-cargadas de demostración (`assets/garments/`).

3. **Asesor de Moda IA (`Asesor IA`)**
   - Puntuación visual del outfit actual (*Match Score*).
   - Recomendaciones personalizadas por estatura, somatotipo y subtono de piel.
   - Paleta interactiva de 5 colores que tiñe la prenda superior en el visor 3D con un toque.

4. **Escáner Biométrico & Enchufes Cloud (`Escáner`)**
   - Carga de foto frontal de referencia y sincronización de medidas base.
   - Adaptadores listos para conectar:
     - **IDM-VTON / Virtual Try-On API**
     - **remove.bg API**
     - **MediaPipe / Vision Landmarks API**

## Estructura del proyecto

```text
Modix/
├── index.html                    # Shell PWA móvil con 4 pantallas
├── manifest.json                 # Manifiesto PWA / Android TWA
├── sw.js                         # Service Worker para soporte offline
├── assets/
│   ├── garments/                 # Prendas editoriales de estudio
│   └── icons/                    # Icono monograma Modix
└── src/
    ├── styles/main.css           # Sistema de diseño oscuro de alto contraste
    ├── 3d/avatarEngine.js        # Motor 3D Three.js (morfología, ropa adaptativa, animaciones)
    ├── services/apiAdapters.js   # Endpoints Cloud IA + recorte local con Canvas
    ├── services/fashionAdvisor.js# Motor de recomendación de outfits y paletas
    └── app.js                    # Controlador de estado e interfaz
```

## Cómo ejecutarlo localmente

```bash
python3 -m http.server 8080
```
Luego abre `http://localhost:8080` en tu navegador (o despliega directamente con GitHub Pages desde la rama `main`).