# 🎨 OpenSketcher 

**OpenSketcher**  adalah aplikasi *Virtual Whiteboard* berbasis web yang ringan dan intuitif. Aplikasi ini menawarkan sensasi menggambar diagram, wireframe, atau catatan visual dengan gaya **"Hand-Drawn"** (sketsa tangan) yang organik, langsung dari browser tanpa instalasi.

![OpenSketcher Preview]([https://via.placeholder.com/1200x600?text=OpenSketcher+Preview+Image](https://opensketcher.vercel.app/)) 


## ✨ Fitur Utama

### 🛠️ Drawing Tools
* **Basic Shapes:** Kotak, Lingkaran, Diamond (wajik) dengan gaya garis kasar.
* **Connectors:** Garis dan Panah (Arrow) untuk membuat alur diagram.
* **Free Draw:** Pensil bebas untuk sketsa manual.
* **Text:** Menambahkan label atau catatan langsung di kanvas.
* **Swipe Eraser:** Penghapus dengan efek *masking* yang bisa diatur ukurannya.

### 🖼️ Image Manipulation
* **Upload:** Dukungan upload gambar dari perangkat.
* **Transform:** Rotasi (90°), Flip Horizontal/Vertical.
* **Filters:** Terapkan efek visual seperti Grayscale, Sepia, Blur, Contrast, dll.

### 🚀 Navigasi & Kontrol
* **Infinite Canvas Feel:** Geser (Pan) dan Zoom (Scroll/Button) tanpa batas.
* **Undo/Redo:** Sistem riwayat aksi tanpa batas.
* **Customization:** Atur warna stroke, fill, ketebalan garis, dan opasitas.
* **Responsive:** Panel UI yang rapi dengan dukungan Dark Mode/Light Mode.

### 💾 Ekspor Fleksibel
* **Multi-Format:** Simpan ke **PNG**, **JPG**, atau **WEBP**.
* **Compression:** Opsi kompresi bawaan untuk memperkecil ukuran file hasil unduhan.

---

## 🛠️ Tech Stack & Tools

Aplikasi ini dibangun dengan filosofi **"Thin Wrapper"**, memaksimalkan kemampuan browser daripada membebani aplikasi dengan library berat.

| Teknologi | Kegunaan | Alasan Pemilihan |
| :--- | :--- | :--- |
| **React.js** | Framework UI & State | Mengelola sinkronisasi data (posisi garis, warna) dengan tampilan secara efisien. |
| **HTML5 Canvas** | Rendering Engine | Mesin grafis bawaan browser yang sangat cepat (Hardware Accelerated). |
| **Rough.js** | Visual Aesthetic | Satu-satunya library grafis. Mengubah garis lurus menjadi garis "getar" estetik ala sketsa tangan. |
| **Tailwind CSS** | Styling UI | Mempercepat pembuatan layout Toolbar, Sidebar, dan Modal yang responsif. |
| **Lucide React** | Iconography | Ikon SVG yang ringan dan tajam. |

---

## 🧠 "Otak" di Balik Layar (Algoritma & Logika)

Aplikasi ini menggunakan **Matematika Murni** dan Algoritma Native untuk fungsi utamanya, tanpa ketergantungan pada library manajemen kanvas besar (seperti Fabric.js atau Konva).

### 1. Rendering Loop (Immediate Mode)
Berbeda dengan HTML DOM, Canvas bekerja seperti *Game Engine*.
* **Logika:** Setiap ada perubahan (mouse bergerak/klik), aplikasi menghapus seluruh layar (`ctx.clearRect`) dan menggambar ulang semua elemen dari array data dalam sepersekian detik (60 FPS).

### 2. Transformasi Koordinat (Zoom & Pan)
Menggunakan **Matriks Transformasi 2D** untuk memetakan posisi mouse di layar ke posisi di dalam "dunia" gambar.
* **Rumus:** `WorldX = (ScreenX - PanX) / ZoomLevel`
* Ini memastikan tinta jatuh tepat di ujung kursor meskipun layar sedang di-zoom 5x atau digeser jauh.

### 3. Hit Detection (Seleksi Objek)
Bagaimana komputer tahu kamu mengklik sebuah garis tipis?
* **Shape:** Menggunakan *Axis-Aligned Bounding Box (AABB)*.
* **Line/Arrow:** Menggunakan rumus **Jarak Titik ke Garis**. Kita menghitung jarak tegak lurus dari kursor ke persamaan garis matematika.

### 4. Swipe Eraser (Masking)
Penghapus tidak menghapus data array secara destruktif saat digosok.
* **Teknik:** `Global Composite Operation`.
* Penghapus mengubah mode blending menjadi `destination-out`, yang artinya "lukis transparansi di atas piksel yang ada".

### 5. Native Image Compression
Fitur ekspor dan kompresi tidak menggunakan library eksternal.
* **Implementasi:** Menggunakan API browser `canvas.toDataURL(mimeType, quality)`.
* Algoritma browser (seperti encoder WebP/JPEG) secara otomatis membuang data warna yang tidak perlu berdasarkan parameter kualitas (0.0 - 1.0) yang dipilih user.

---

## 💻 Cara Menjalankan (Installation)

Pastikan **Node.js** sudah terinstall di komputer Anda.

1.  **Clone Repository**
    ```bash
    git clone [https://github.com/username/opensketcher.git](https://github.com/username/opensketcher.git)
    cd opensketcher
    ```

2.  **Install Dependencies**
    ```bash
    npm install
    ```

3.  **Jalankan Server Development**
    ```bash
    npm run dev
    ```

4.  Buka browser dan akses `http://localhost:5173`.

---

## ⌨️ Shortcut (Kontrol)

* **Scroll Mouse:** Zoom In / Zoom Out (mengarah ke kursor).
* **Middle Mouse Button (Hold):** Geser Kanvas (Pan).
* **Tombol Tangan (Hand Tool):** Geser Kanvas (Pan).
* **Klik Sembarang (Text Tool):** Simpan teks.

---

## 📜 Lisensi

Project ini dibuat untuk tujuan pembelajaran dan eksplorasi teknologi Web Graphics.
Didistribusikan di bawah lisensi **MIT**.

---

*Dibuat dengan ❤️ menggunakan React & RoughJS.*
