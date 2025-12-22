import React, { useLayoutEffect, useState, useEffect, useRef } from "react";
import rough from "roughjs/bin/rough";
import {
  Square, Circle, Minus, PenTool, Undo, Redo,
  Download, Moon, Sun, Trash2, Image as ImageIcon, Type,
  MousePointer2, Hand, Diamond, Search, ZoomIn, ZoomOut, RotateCcw,
  MoveRight, Eraser, ChevronDown, FlipHorizontal, RotateCw, RotateCcw as RotateLeftIcon,
  Palette, Sparkles, X, Check
} from "lucide-react";

// --- KONSTANTA LAYOUT ---
const LEFT_PANEL_WIDTH = 320;
const HEADER_HEIGHT = 64;

// --- DEFINISI WARNA ---
const colors = [
  '#000000', '#ef4444', '#22c55e', '#3b82f6', '#f59e0b',
  '#a855f7', '#06b6d4', '#ec4899', '#64748b', '#ffffff'
];

// --- DEFINISI FILTER GAMBAR ---
const imageFilters = [
    { name: 'Normal', value: 'none' },
    { name: 'Grayscale', value: 'grayscale(100%)' },
    { name: 'Sepia', value: 'sepia(100%)' },
    { name: 'Blur', value: 'blur(2px)' },
    { name: 'Contrast', value: 'contrast(150%)' },
    { name: 'Brightness', value: 'brightness(120%)' },
    { name: 'Invert', value: 'invert(100%)' },
];

// --- HELPER FUNCTIONS ---
const distance = (a, b) => Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2));

function isPointNearElement(x, y, element) {
  const { x1, y1, x2, y2, type } = element;
  const contextMargin = 10;

  switch (type) {
    case "line":
    case "arrow":
      const a = { x: x1, y: y1 };
      const b = { x: x2, y: y2 };
      const c = { x, y };
      const offset = distance(a, b) - (distance(a, c) + distance(b, c));
      return Math.abs(offset) < 1;
    case "rectangle":
    case "diamond":
    case "image":
      const minX = Math.min(x1, x2);
      const maxX = Math.max(x1, x2);
      const minY = Math.min(y1, y2);
      const maxY = Math.max(y1, y2);
      return x >= minX - contextMargin && x <= maxX + contextMargin && y >= minY - contextMargin && y <= maxY + contextMargin;
    case "circle":
      const center = { x: x1, y: y1 };
      const radius = distance(center, { x: x2, y: y2 });
      const clickDistance = distance(center, { x, y });
      return Math.abs(clickDistance - radius) < contextMargin || clickDistance < radius;
    case "pencil":
      const betweenAnyPoint = element.points.some((point, index) => {
        if (index === 0) return false;
        const prevPoint = element.points[index - 1];
        const a = { x: prevPoint[0], y: prevPoint[1] };
        const b = { x: point[0], y: point[1] };
        const c = { x, y };
        const offset = distance(a, b) - (distance(a, c) + distance(b, c));
        return Math.abs(offset) < 2;
      });
      return betweenAnyPoint;
    case "text":
        const textWidth = element.text ? element.text.length * 12 : 20;
        const textHeight = 24;
        return x >= x1 && x <= x1 + textWidth && y >= y1 - textHeight && y <= y1;
    default:
      return false;
  }
}

function drawArrow(roughCanvas, x1, y1, x2, y2, options) {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const headLength = 20;
    roughCanvas.line(x1, y1, x2, y2, options);
    roughCanvas.line(x2, y2, x2 - headLength * Math.cos(angle - Math.PI / 6), y2 - headLength * Math.sin(angle - Math.PI / 6), options);
    roughCanvas.line(x2, y2, x2 - headLength * Math.cos(angle + Math.PI / 6), y2 - headLength * Math.sin(angle + Math.PI / 6), options);
}

function drawDiamond(roughCanvas, x1, y1, x2, y2, options) {
  const width = x2 - x1;
  const height = y2 - y1;
  const midX = x1 + width / 2;
  const midY = y1 + height / 2;
  roughCanvas.polygon([
    [midX, y1],
    [x2, midY],
    [midX, y2],
    [x1, midY]
  ], options);
}

// --- UI COMPONENTS ---
const IconButton = ({ icon: Icon, active, onClick, title, className = "", hasDropdown = false }) => (
  <button
    className={`relative p-2.5 rounded-lg transition-all flex items-center justify-center gap-1 ${active ? "bg-brand-primary text-white shadow-md" : "text-dark-muted hover:bg-dark-hover hover:text-dark-text"} ${className}`}
    onClick={onClick}
    title={title}
  >
    <Icon size={20} strokeWidth={2} />
    {hasDropdown && <ChevronDown size={14} className="opacity-70" />}
  </button>
);

const ColorPicker = ({ label, selectedColor, onChange, allowTransparent }) => (
  <div className="mb-4">
    <label className="block text-sm font-medium text-dark-muted mb-3">{label}</label>
    <div className="grid grid-cols-5 gap-3">
      {allowTransparent && (
        <button
          className={`w-8 h-8 rounded-full border-2 flex items-center justify-center ${selectedColor === 'transparent' ? 'border-brand-primary' : 'border-dark-border'}`}
          onClick={() => onChange('transparent')}
          title="Transparent"
        >
          <div className="w-full h-full rounded-full bg-dots opacity-50"></div>
        </button>
      )}
      {colors.map(color => (
        <button
          key={color}
          className={`w-8 h-8 rounded-full border-2 transition-transform hover:scale-110 ${selectedColor === color ? 'border-brand-primary' : 'border-transparent'}`}
          style={{ backgroundColor: color }}
          onClick={() => onChange(color)}
        />
      ))}
    </div>
  </div>
);

// --- MAIN APP COMPONENT ---
const App = () => {
  const [elements, setElements] = useState([]);
  const [action, setAction] = useState("none");
  const [tool, setTool] = useState("selection");
  const [selectedElement, setSelectedElement] = useState(null);
  const [darkMode, setDarkMode] = useState(true);
  const [history, setHistory] = useState([[]]);
  const [historyStep, setHistoryStep] = useState(0);
  const [windowSize, setWindowSize] = useState({ width: window.innerWidth, height: window.innerHeight });

  // Shape Dropdown State
  const [activeShape, setActiveShape] = useState("rectangle");
  const [isShapeDropdownOpen, setIsShapeDropdownOpen] = useState(false);
  const [isFilterDropdownOpen, setIsFilterDropdownOpen] = useState(false);

  // --- EXPORT MODAL STATE ---
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportFormat, setExportFormat] = useState('png'); // 'png', 'jpeg', 'webp'
  const [enableCompression, setEnableCompression] = useState(false);

  // Viewport
  const [viewOffset, setViewOffset] = useState({ x: 0, y: 0 });
  const [zoomLevel, setZoomLevel] = useState(1);
  const [lastMousePos, setLastMousePos] = useState(null);

  // Styling State
  const [strokeColor, setStrokeColor] = useState("#22c55e");
  const [fillColor, setFillColor] = useState("transparent");
  const [strokeWidth, setStrokeWidth] = useState(5);
  const [opacity, setOpacity] = useState(100);

  // Text Input State
  const [textInputValue, setTextInputValue] = useState("");
  const [textInputPos, setTextInputPos] = useState(null);
  const textInputRef = useRef(null);
  const fileInputRef = useRef(null);

  const getCanvasCoordinates = (event) => {
    const clientX = event.clientX - LEFT_PANEL_WIDTH;
    const clientY = event.clientY - HEADER_HEIGHT;
    return {
      x: (clientX - viewOffset.x) / zoomLevel,
      y: (clientY - viewOffset.y) / zoomLevel
    };
  };

  const handleZoomIn = () => setZoomLevel(prev => Math.min(prev + 0.1, 5));
  const handleZoomOut = () => setZoomLevel(prev => Math.max(prev - 0.1, 0.1));
  const handleResetView = () => { setZoomLevel(1); setViewOffset({ x: 0, y: 0 }); };

  const handleWheel = (event) => {
      const scaleAmount = -event.deltaY * 0.001;
      const newZoom = Math.min(Math.max(zoomLevel * (1 + scaleAmount), 0.1), 5);
      
      const mouseX = event.clientX - LEFT_PANEL_WIDTH;
      const mouseY = event.clientY - HEADER_HEIGHT;
      const worldX = (mouseX - viewOffset.x) / zoomLevel;
      const worldY = (mouseY - viewOffset.y) / zoomLevel;
      const newViewX = mouseX - worldX * newZoom;
      const newViewY = mouseY - worldY * newZoom;

      setZoomLevel(newZoom);
      setViewOffset({ x: newViewX, y: newViewY });
  };

  useEffect(() => {
    const handleResize = () => setWindowSize({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', handleResize);
    if (darkMode) document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
    return () => window.removeEventListener('resize', handleResize);
  }, [darkMode]);

  useEffect(() => {
    if (action === "writing" && textInputRef.current) {
        setTimeout(() => { if(textInputRef.current) textInputRef.current.focus(); }, 100);
    }
  }, [action]);

  // --- RENDER LOOP ---
  useLayoutEffect(() => {
    const canvas = document.getElementById("canvas");
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    ctx.save();
    ctx.setTransform(zoomLevel, 0, 0, zoomLevel, viewOffset.x, viewOffset.y);

    const roughCanvas = rough.canvas(canvas);

    elements.forEach((element) => {
      if (element.type === "eraser") {
        ctx.globalCompositeOperation = "destination-out";
        ctx.beginPath();
        ctx.lineWidth = element.strokeWidth;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        if (element.points && element.points.length > 0) {
            ctx.moveTo(element.points[0][0], element.points[0][1]);
            element.points.forEach(point => ctx.lineTo(point[0], point[1]));
        }
        ctx.stroke();
        ctx.globalCompositeOperation = "source-over";
        return;
      }

      const baseOptions = {
        stroke: element.strokeColor || strokeColor,
        strokeWidth: element.strokeWidth || strokeWidth,
        roughness: 1,
        bowing: 0.5,
        opacity: (element.opacity || opacity) / 100,
        seed: element.seed 
      };

      const elementFill = element.fillColor || fillColor;
      const options = elementFill !== 'transparent'
        ? { ...baseOptions, fill: elementFill, fillStyle: 'hachure', fillWeight: strokeWidth / 2, hachureGap: 4 }
        : baseOptions;

      if (selectedElement && element.id === selectedElement.id) {
        options.stroke = "#FF6B6B"; options.roughness = 2; options.strokeWidth = options.strokeWidth + 1;
      }

      switch (element.type) {
        case "rectangle": roughCanvas.rectangle(element.x1, element.y1, element.x2 - element.x1, element.y2 - element.y1, options); break;
        case "diamond": drawDiamond(roughCanvas, element.x1, element.y1, element.x2, element.y2, options); break;
        case "line": roughCanvas.line(element.x1, element.y1, element.x2, element.y2, options); break;
        case "arrow": drawArrow(roughCanvas, element.x1, element.y1, element.x2, element.y2, options); break;
        case "circle":
          const diameter = Math.sqrt(Math.pow(element.x2 - element.x1, 2) + Math.pow(element.y2 - element.y1, 2));
          roughCanvas.circle(element.x1, element.y1, diameter, options); break;
        case "pencil":
          roughCanvas.curve(element.points, { ...options, roughness: 0.5, simplification: 0 }); break;
        case "text":
          ctx.font = `24px 'Patrick Hand', cursive`;
          ctx.fillStyle = options.stroke;
          ctx.globalAlpha = options.opacity;
          ctx.fillText(element.text, element.x1, element.y1);
          ctx.globalAlpha = 1;
          break;
        case "image":
          if (element.imgObj && element.imgObj instanceof HTMLImageElement) {
            const width = element.x2 - element.x1;
            const height = element.y2 - element.y1;
            const cx = element.x1 + width / 2;
            const cy = element.y1 + height / 2;

            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate((element.rotation || 0) * Math.PI / 180);
            ctx.scale(element.scaleX || 1, 1);
            ctx.filter = element.filter || 'none';
            ctx.globalAlpha = options.opacity;
            try { ctx.drawImage(element.imgObj, -width / 2, -height / 2, width, height); } 
            catch (error) { console.error("Gagal render gambar:", error); }
            ctx.restore();

            if (selectedElement && element.id === selectedElement.id) {
               roughCanvas.rectangle(element.x1, element.y1, element.x2 - element.x1, element.y2 - element.y1, { stroke: "#FF6B6B", strokeWidth: 2, fill: 'transparent' });
            }
          }
          break;
        default: break;
      }
    });

    ctx.restore();
  }, [elements, selectedElement, windowSize, strokeColor, fillColor, strokeWidth, opacity, darkMode, viewOffset, zoomLevel]);

  // --- STATE UPDATERS & HISTORY ---
  const updateElement = (id, x1, y1, x2, y2, type) => {
    const elementsCopy = [...elements];
    if (type === "pencil" || type === "eraser") {
      elementsCopy[id].points = [...elementsCopy[id].points, [x2, y2]];
    } else {
      elementsCopy[id] = { ...elementsCopy[id], x1, y1, x2, y2 };
    }
    setElements(elementsCopy);
  };

  const saveHistory = () => {
      const currentElementsStr = JSON.stringify(elements);
      const newHistory = history.slice(0, historyStep + 1);
      if(newHistory.length > 0 && JSON.stringify(newHistory[newHistory.length-1]) === currentElementsStr) return;
      newHistory.push(JSON.parse(currentElementsStr));
      setHistory(newHistory);
      setHistoryStep(newHistory.length - 1);
  };

  const restoreElements = (elementsData) => {
      return elementsData.map(el => {
          if (el.type === "image" && el.imgSrc && !el.imgObj) {
              const img = new Image();
              img.src = el.imgSrc;
              return { ...el, imgObj: img };
          }
          return el;
      });
  };

  // --- EVENT HANDLERS ---
  const handleMouseDown = (event) => {
    if (action === "writing") { event.preventDefault(); handleTextSubmit(); return; }
    if (event.button === 1 || tool === "hand") { setAction("panning"); setLastMousePos({ x: event.clientX, y: event.clientY }); return; }

    const { x, y } = getCanvasCoordinates(event);

    if (tool === "selection") {
      const clickedElement = elements.findLast(el => isPointNearElement(x, y, el));
      if (clickedElement) {
        setSelectedElement(clickedElement);
        setStrokeColor(clickedElement.strokeColor || strokeColor);
        setFillColor(clickedElement.fillColor || fillColor);
        setStrokeWidth(clickedElement.strokeWidth || strokeWidth);
        setOpacity(clickedElement.opacity || opacity);

        setAction("moving");
        const offsetX = x - clickedElement.x1;
        const offsetY = y - clickedElement.y1;
        setSelectedElement({ ...clickedElement, offsetX, offsetY });
      } else {
        setSelectedElement(null);
        setIsFilterDropdownOpen(false); 
      }
      return;
    }

    if (tool === "text") {
      event.preventDefault(); setAction("writing"); setTextInputPos({ x, y }); setTextInputValue(""); setSelectedElement(null); return;
    }

    const id = elements.length > 0 ? elements[elements.length - 1].id + 1 : 0;
    const elementType = (tool === 'shape') ? activeShape : tool;

    const newElement = {
      id, x1: x, y1: y, x2: x, y2: y, type: elementType,
      strokeColor, fillColor, strokeWidth, opacity,
      seed: Math.floor(Math.random() * 2 ** 31),
      rotation: 0, scaleX: 1, filter: 'none'
    };

    if (tool === "pencil" || tool === "eraser") newElement.points = [[x, y]];
    
    setElements([...elements, newElement]);
    setSelectedElement(newElement);
    setAction("drawing");
  };

  const handleMouseMove = (event) => {
    if (action === "panning") {
        const deltaX = event.clientX - lastMousePos.x;
        const deltaY = event.clientY - lastMousePos.y;
        setViewOffset(prev => ({ x: prev.x + deltaX, y: prev.y + deltaY }));
        setLastMousePos({ x: event.clientX, y: event.clientY });
        return;
    }
    const { x, y } = getCanvasCoordinates(event);
    
    if (action === "drawing") {
      const index = elements.findIndex(el => el.id === selectedElement.id);
      if (index !== -1) updateElement(index, elements[index].x1, elements[index].y1, x, y, selectedElement.type);
    } 
    else if (action === "moving" && selectedElement) {
      const { id, x1, y1, x2, y2, type, offsetX, offsetY } = selectedElement;
      const width = x2 - x1;
      const height = y2 - y1;
      const newX1 = x - offsetX;
      const newY1 = y - offsetY;
      const index = elements.findIndex(el => el.id === id);
      if (index !== -1) {
        if (type === "pencil" || type === "eraser") {
          const dx = newX1 - x1;
          const dy = newY1 - y1;
          const newPoints = elements[index].points.map(p => [p[0] + dx, p[1] + dy]);
          setElements(prev => {
            const copy = [...prev];
            copy[index] = { ...copy[index], points: newPoints, x1: newX1, y1: newY1 };
            return copy;
          });
        } else {
          updateElement(index, newX1, newY1, newX1 + width, newY1 + height, type);
        }
      }
    }
  };

  const handleMouseUp = () => {
    if (action === "drawing" || action === "moving") saveHistory();
    if (action !== "writing") setAction("none");
    setLastMousePos(null);
  };

  const handleTextSubmit = () => {
    if (textInputValue.trim() !== "") {
      const id = elements.length > 0 ? elements[elements.length - 1].id + 1 : 0;
      setElements([...elements, { id, x1: textInputPos.x, y1: textInputPos.y, type: "text", text: textInputValue, strokeColor, opacity, seed: Math.floor(Math.random() * 2 ** 31) }]);
      saveHistory();
    }
    setAction("none"); setTextInputPos(null); setTool("selection");
  };

  // --- IMAGE ACTIONS ---
  const triggerImageUpload = () => { if(fileInputRef.current) fileInputRef.current.click(); };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        const base64Data = event.target.result;
        img.onload = () => {
          const aspectRatio = img.height / img.width;
          const baseWidth = 300;
          const baseHeight = baseWidth * aspectRatio;
          const canvasVisibleWidth = (windowSize.width - LEFT_PANEL_WIDTH) / zoomLevel;
          const canvasVisibleHeight = (windowSize.height - HEADER_HEIGHT - 48) / zoomLevel;
          const startX = (canvasVisibleWidth / 2) - (viewOffset.x / zoomLevel) - (baseWidth / 2);
          const startY = (canvasVisibleHeight / 2) - (viewOffset.y / zoomLevel) - (baseHeight / 2);
          const id = elements.length > 0 ? elements[elements.length - 1].id + 1 : 0;
          
          setElements([...elements, { 
              id, type: "image", x1: startX, y1: startY, x2: startX + baseWidth, y2: startY + baseHeight, 
              imgObj: img, imgSrc: base64Data,
              opacity, seed: Math.floor(Math.random() * 2 ** 31),
              rotation: 0, scaleX: 1, filter: 'none'
          }]);
          saveHistory(); setTool("selection");
        };
        img.src = base64Data;
      };
      reader.readAsDataURL(file);
    }
    e.target.value = null;
  };

  const updateSelectedElementStyle = (property, value) => {
    if (property === 'strokeColor') setStrokeColor(value);
    if (property === 'fillColor') setFillColor(value);
    if (property === 'strokeWidth') setStrokeWidth(value);
    if (property === 'opacity') setOpacity(value);

    if (selectedElement) {
        updateElementProperty(selectedElement.id, property, value);
    }
  };

  const updateElementProperty = (id, property, value) => {
      const index = elements.findIndex(el => el.id === id);
      if (index !== -1) {
        const newElements = [...elements];
        newElements[index] = { ...newElements[index], [property]: value };
        setElements(newElements);
        if(selectedElement && selectedElement.id === id) {
            setSelectedElement(newElements[index]);
        }
        saveHistory();
      }
  };

  const rotateImage = (angle) => {
      if(selectedElement && selectedElement.type === 'image') {
          const newRotation = (selectedElement.rotation || 0) + angle;
          updateElementProperty(selectedElement.id, 'rotation', newRotation);
      }
  };

  const flipImage = () => {
      if(selectedElement && selectedElement.type === 'image') {
          const newScaleX = (selectedElement.scaleX || 1) * -1;
          updateElementProperty(selectedElement.id, 'scaleX', newScaleX);
      }
  };

  const applyFilter = (filterValue) => {
      if(selectedElement && selectedElement.type === 'image') {
          updateElementProperty(selectedElement.id, 'filter', filterValue);
          setIsFilterDropdownOpen(false);
      }
  };

  const undo = () => { 
      if (historyStep > 0) {
          const newStep = historyStep - 1;
          const restored = restoreElements(JSON.parse(JSON.stringify(history[newStep])));
          setElements(restored);
          setHistoryStep(newStep);
      }
  };
  
  const redo = () => { 
      if (historyStep < history.length - 1) {
          const newStep = historyStep + 1;
          const restored = restoreElements(JSON.parse(JSON.stringify(history[newStep])));
          setElements(restored);
          setHistoryStep(newStep);
      }
  };
  
  // --- EXPORT LOGIC BARU ---
  const handleOpenExportModal = () => {
      setSelectedElement(null);
      setShowExportModal(true);
  };

  const performExport = () => {
      // 1. Cek Zoom/Pan sebelum export
      if(zoomLevel !== 1 || viewOffset.x !== 0 || viewOffset.y !== 0) {
          if(!window.confirm("View will be reset to 100% for export. Continue?")) return;
          handleResetView();
      }

      // 2. Beri sedikit waktu untuk render ulang (jika view di-reset)
      setTimeout(() => {
          const canvas = document.getElementById("canvas"); 
          const mimeType = `image/${exportFormat}`;
          
          // 3. Tentukan Kualitas Kompresi
          // Jika format PNG, quality param diabaikan oleh browser (selalu lossless).
          // Jika JPEG/WEBP, quality param 0.0 - 1.0.
          // Jika user pilih compress, kita set ke 0.7 (70%), jika tidak 1.0 (100%).
          const quality = enableCompression ? 0.7 : 1.0;

          const dataUrl = canvas.toDataURL(mimeType, quality);
          
          // 4. Download File
          const a = document.createElement("a"); 
          a.href = dataUrl;
          const fileName = `creatify-export-${new Date().getTime()}`;
          a.download = `${fileName}.${exportFormat}`; // .png, .jpeg, .webp
          a.click(); 
          
          // Tutup Modal
          setShowExportModal(false);
      }, 200);
  };

  const clearCanvas = () => { if (window.confirm("Clear all?")) setElements([]), setHistory([[]]), setHistoryStep(0); };

  const getActiveShapeIcon = () => {
      switch(activeShape) {
          case 'rectangle': return Square;
          case 'circle': return Circle;
          case 'diamond': return Diamond;
          case 'line': return Minus;
          case 'arrow': return MoveRight;
          default: return Square;
      }
  };
  const ActiveShapeIcon = getActiveShapeIcon();

  return (
    <div className="h-screen w-screen overflow-hidden bg-gray-100 dark:bg-dark-bg font-sans">
      
      {/* --- TOP NAVBAR --- */}
      <div className="fixed top-0 left-0 right-0 h-16 bg-white dark:bg-dark-panel border-b dark:border-dark-border flex items-center justify-between px-4 z-20 shadow-sm">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-brand-primary rounded-lg flex items-center justify-center text-white">
            <PenTool size={18} />
          </div>
          <span className="text-xl font-semibold text-gray-800 dark:text-dark-text">Creatify</span>
        </div>

        {/* --- MAIN TOOLBAR --- */}
        <div className="flex items-center gap-1 bg-gray-100 dark:bg-dark-bg p-1 rounded-xl border dark:border-dark-border relative">
          <IconButton icon={MousePointer2} active={tool === "selection"} onClick={() => setTool("selection")} title="Selection" />
          <IconButton icon={Hand} active={tool === "hand"} onClick={() => setTool("hand")} title="Pan Tool" />
          <div className="w-[1px] h-6 bg-gray-300 dark:bg-dark-border mx-1"></div>
          
          <div className="relative">
              <IconButton 
                  icon={ActiveShapeIcon} 
                  active={tool === "shape" || ["rectangle", "circle", "diamond", "line", "arrow"].includes(tool)} 
                  onClick={() => setIsShapeDropdownOpen(!isShapeDropdownOpen)}
                  title="Shapes"
                  hasDropdown
              />
              {isShapeDropdownOpen && (
                  <>
                  <div className="fixed inset-0 z-30" onClick={() => setIsShapeDropdownOpen(false)}></div>
                  <div className="absolute top-full left-0 mt-2 bg-white dark:bg-dark-panel border dark:border-dark-border shadow-xl rounded-lg p-2 flex flex-col gap-1 z-40 min-w-[150px]">
                      {[
                          { id: 'rectangle', icon: Square, label: 'Rectangle' },
                          { id: 'circle', icon: Circle, label: 'Circle' },
                          { id: 'diamond', icon: Diamond, label: 'Diamond' },
                          { id: 'line', icon: Minus, label: 'Line' },
                          { id: 'arrow', icon: MoveRight, label: 'Arrow' },
                      ].map(shape => (
                          <button 
                              key={shape.id}
                              className="flex items-center gap-2 p-2 hover:bg-gray-100 dark:hover:bg-dark-hover rounded text-sm text-gray-700 dark:text-gray-200"
                              onClick={() => {
                                  setActiveShape(shape.id);
                                  setTool("shape");
                                  setIsShapeDropdownOpen(false);
                              }}
                          >
                              <shape.icon size={16} />
                              {shape.label}
                          </button>
                      ))}
                  </div>
                  </>
              )}
          </div>

          <IconButton icon={PenTool} active={tool === "pencil"} onClick={() => setTool("pencil")} title="Draw" />
          <IconButton icon={Type} active={tool === "text"} onClick={() => setTool("text")} title="Text" />
          <IconButton icon={Eraser} active={tool === "eraser"} onClick={() => setTool("eraser")} title="Swipe Eraser" />
          
          <div className="w-[1px] h-6 bg-gray-300 dark:bg-dark-border mx-1"></div>
          
          {selectedElement && selectedElement.type === 'image' ? (
              <>
                 <div className="flex items-center gap-1 bg-brand-primary/10 px-1 rounded">
                    <IconButton icon={RotateLeftIcon} onClick={() => rotateImage(-90)} title="Rotate Left" className="text-brand-primary" />
                    <IconButton icon={RotateCw} onClick={() => rotateImage(90)} title="Rotate Right" className="text-brand-primary" />
                    <IconButton icon={FlipHorizontal} onClick={flipImage} title="Flip Horizontal" className="text-brand-primary" />
                    
                    <div className="relative">
                        <IconButton icon={Sparkles} active={isFilterDropdownOpen} onClick={() => setIsFilterDropdownOpen(!isFilterDropdownOpen)} title="Filters" className="text-brand-primary" hasDropdown/>
                         {isFilterDropdownOpen && (
                            <>
                            <div className="fixed inset-0 z-30" onClick={() => setIsFilterDropdownOpen(false)}></div>
                            <div className="absolute top-full right-0 mt-2 bg-white dark:bg-dark-panel border dark:border-dark-border shadow-xl rounded-lg p-2 flex flex-col gap-1 z-40 min-w-[150px]">
                                {imageFilters.map(f => (
                                    <button 
                                        key={f.name}
                                        className={`text-left px-3 py-2 rounded text-sm hover:bg-gray-100 dark:hover:bg-dark-hover ${selectedElement.filter === f.value ? 'font-bold text-brand-primary' : 'text-gray-700 dark:text-gray-200'}`}
                                        onClick={() => applyFilter(f.value)}
                                    >
                                        {f.name}
                                    </button>
                                ))}
                            </div>
                            </>
                        )}
                    </div>
                 </div>
                 <div className="w-[1px] h-6 bg-gray-300 dark:bg-dark-border mx-1"></div>
              </>
          ) : (
              <>
                <IconButton icon={ImageIcon} title="Insert Image" onClick={triggerImageUpload} />
                <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleImageUpload} />
                <div className="w-[1px] h-6 bg-gray-300 dark:bg-dark-border mx-1"></div>
              </>
          )}

          <IconButton icon={Undo} onClick={undo} disabled={historyStep === 0} title="Undo" className={historyStep === 0 ? "opacity-50" : ""}/>
          <IconButton icon={Redo} onClick={redo} disabled={historyStep === history.length - 1} title="Redo" className={historyStep === history.length - 1 ? "opacity-50" : ""} />
          <IconButton icon={Trash2} onClick={clearCanvas} title="Clear Canvas" className="hover:bg-red-100 hover:text-red-500 dark:hover:bg-red-900/30" />
        </div>
        <div className="w-32"></div>
      </div>

      {/* --- MAIN CONTENT --- */}
      <div className="flex h-full pt-16">
        
        {/* --- LEFT PANEL --- */}
        <div className={`w-[320px] bg-white dark:bg-dark-panel border-r dark:border-dark-border p-6 flex flex-col gap-8 z-10 overflow-y-auto shrink-0`}>
          <ColorPicker label="Stroke" selectedColor={strokeColor} onChange={(val) => updateSelectedElementStyle('strokeColor', val)} />
          <ColorPicker label="Fill" selectedColor={fillColor} onChange={(val) => updateSelectedElementStyle('fillColor', val)} allowTransparent />
          <div>
            <div className="flex justify-between mb-2">
              <label className="text-sm font-medium text-dark-muted">Stroke / Eraser Width</label>
              <span className="text-sm text-dark-text">{strokeWidth}px</span>
            </div>
            <input type="range" min="1" max="50" value={strokeWidth} onChange={(e) => updateSelectedElementStyle('strokeWidth', parseInt(e.target.value))} className="w-full"/>
          </div>
          <div>
             <div className="flex justify-between mb-2">
              <label className="text-sm font-medium text-dark-muted">Opacity</label>
              <span className="text-sm text-dark-text">{opacity}%</span>
            </div>
            <input type="range" min="10" max="100" value={opacity} onChange={(e) => updateSelectedElementStyle('opacity', parseInt(e.target.value))} className="w-full"/>
          </div>
        </div>

        {/* --- CANVAS AREA --- */}
        <div 
          className={`flex-1 relative bg-dots overflow-hidden ${tool === 'hand' ? (action === 'panning' ? 'cursor-grabbing' : 'cursor-grab') : ''}`}
          style={{
              backgroundPosition: `${viewOffset.x}px ${viewOffset.y}px`,
              backgroundSize: `${24 * zoomLevel}px ${24 * zoomLevel}px`
          }}
          onWheel={handleWheel}
        >
          <canvas
            id="canvas"
            width={windowSize.width - LEFT_PANEL_WIDTH} 
            height={windowSize.height - HEADER_HEIGHT - 48}
            className={`block touch-none ${tool === 'selection' ? 'cursor-default' : tool !== 'hand' ? 'cursor-crosshair' : ''}`}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
          />

          {action === "writing" && textInputPos && (
            <textarea
              ref={textInputRef}
              value={textInputValue}
              onChange={(e) => setTextInputValue(e.target.value)}
              onBlur={handleTextSubmit}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleTextSubmit(); } }}
              autoFocus
              className="absolute z-30 bg-white/50 dark:bg-black/50 backdrop-blur-sm outline-none resize-none overflow-hidden border-2 border-brand-primary rounded p-1 font-hand text-2xl text-gray-800 dark:text-gray-100 shadow-xl"
              style={{ 
                  left: (textInputPos.x * zoomLevel) + viewOffset.x, 
                  top: (textInputPos.y * zoomLevel) + viewOffset.y - 20,
                  minWidth: "150px", 
                  minHeight: "1.5em",
                  transformOrigin: "top left",
                  transform: `scale(${zoomLevel})` 
              }} 
            />
          )}
        </div>
      </div>

      {/* --- BOTTOM BAR --- */}
      <div className="fixed bottom-4 left-1/2 transform -translate-x-1/2 h-12 bg-white dark:bg-dark-panel rounded-full shadow-lg border dark:border-dark-border flex items-center px-2 gap-1 z-20">
         <IconButton icon={Search} title="Search (Demo)" />
         <div className="w-[1px] h-6 bg-gray-300 dark:bg-dark-border mx-1"></div>
         <IconButton icon={ZoomOut} onClick={handleZoomOut} title="Zoom Out" />
         <span className="text-sm font-medium text-dark-text px-2 min-w-[3.5rem] text-center">{Math.round(zoomLevel * 100)}%</span>
         <IconButton icon={ZoomIn} onClick={handleZoomIn} title="Zoom In" />
         <IconButton icon={RotateCcw} onClick={handleResetView} title="Reset Zoom & Pan" />
         <div className="w-[1px] h-6 bg-gray-300 dark:bg-dark-border mx-1"></div>
         <IconButton icon={Download} onClick={handleOpenExportModal} title="Export Image" />
         <IconButton icon={darkMode ? Sun : Moon} onClick={() => setDarkMode(!darkMode)} title="Toggle Theme" />
      </div>

      {/* --- EXPORT MODAL --- */}
      {showExportModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
              <div className="bg-white dark:bg-dark-panel p-6 rounded-2xl shadow-2xl w-96 border dark:border-dark-border">
                  <div className="flex justify-between items-center mb-4">
                      <h3 className="text-lg font-semibold text-gray-800 dark:text-white">Export Image</h3>
                      <button onClick={() => setShowExportModal(false)} className="text-gray-500 hover:text-red-500"><X size={20}/></button>
                  </div>
                  
                  {/* Format Selection */}
                  <div className="mb-6">
                      <label className="block text-sm font-medium text-gray-600 dark:text-gray-400 mb-2">Format</label>
                      <div className="flex gap-2">
                          {['png', 'jpeg', 'webp'].map(fmt => (
                              <button 
                                key={fmt}
                                onClick={() => setExportFormat(fmt)}
                                className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-colors border ${exportFormat === fmt ? 'bg-brand-primary text-white border-brand-primary' : 'bg-gray-100 dark:bg-dark-hover text-gray-600 dark:text-gray-300 border-transparent hover:bg-gray-200'}`}
                              >
                                {fmt.toUpperCase()}
                              </button>
                          ))}
                      </div>
                  </div>

                  {/* Compression Toggle */}
                  <div className="mb-6 flex items-center justify-between p-3 rounded-lg bg-gray-50 dark:bg-dark-hover/50 border dark:border-dark-border">
                      <div className="flex flex-col">
                          <span className="text-sm font-medium text-gray-800 dark:text-white">Compress Image</span>
                          <span className="text-xs text-gray-500 dark:text-gray-400">Reduce file size (Quality 70%)</span>
                      </div>
                      <button 
                        onClick={() => setEnableCompression(!enableCompression)}
                        className={`w-12 h-6 rounded-full p-1 transition-colors ${enableCompression ? 'bg-brand-primary' : 'bg-gray-300 dark:bg-gray-600'}`}
                      >
                          <div className={`w-4 h-4 bg-white rounded-full shadow-md transform transition-transform ${enableCompression ? 'translate-x-6' : 'translate-x-0'}`}></div>
                      </button>
                  </div>

                  <button 
                    onClick={performExport}
                    className="w-full py-3 bg-brand-primary hover:bg-brand-primary/90 text-white rounded-xl font-medium shadow-lg shadow-brand-primary/30 transition-all flex items-center justify-center gap-2"
                  >
                      <Download size={18}/>
                      Download {exportFormat.toUpperCase()}
                  </button>
              </div>
          </div>
      )}

    </div>
  );
};

export default App;