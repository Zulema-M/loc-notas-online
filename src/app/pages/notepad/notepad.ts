import { Component, OnInit, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Nota } from '../../models/nota.model';
import { FirebaseService } from '../../services/firebase';
import html2pdf from 'html2pdf.js';

@Component({
  selector: 'app-notepad',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './notepad.html',
  styleUrl: './notepad.css'
})
export class NotepadComponent implements OnInit {
  @ViewChild('editorContenido') editorRef!: ElementRef;

  listaNotas: Nota[] = [];
  notaActual: Nota | null = null;
  tituloEditor: string = '';
  
  cargando: boolean = false;
  sidebarActivo: boolean = false;
  modoOscuro: boolean = false; 
  filtroCategoria: string = ''; 
  private timeoutAutosave: any = null; 

  // VARIABLES DE CONTROL DE SEGURIDAD
  esModoInvitado: boolean = false;
  notaPrivadaBloqueada: boolean = false;
  propietarioBloqueado: boolean = false; // Bloqueo anti-intrusos

  constructor(private firebaseService: FirebaseService) {}

  ngOnInit() {
    const rutaActual = window.location.pathname;
    const parametros = window.location.search;

    // 1. SI ES LINK COMPARTIDO (INVITADO)
    if (rutaActual.includes('/share/')) {
      this.esModoInvitado = true;
      const idNota = rutaActual.split('/share/')[1];
      if (idNota) {
        this.escucharNotaCompartida(idNota);
      }
    } 
    // 2. SI INTENTAN ENTRAR A LA RAÍZ PRINCIPAL SIN TU LLAVE SECRETA
    else if (!parametros.includes('admin=zule')) {
      this.propietarioBloqueado = true; // Activa pantalla de bloqueo total
    } 
    // 3. SOLO TÚ ENTRAS SI LA URL TIENE ?admin=zule
    else {
      this.cargarNotasDesdeServicio();
    }

    const temaGuardado = localStorage.getItem('tema');
    if (temaGuardado === 'dark') {
      this.modoOscuro = true;
      document.body.classList.add('dark-theme');
    }
  }

  escucharNotaCompartida(id: string) {
    this.cargando = true;
    this.firebaseService.obtenerNotas().subscribe({
      next: (notas) => {
        const notaEncontrada = notas.find(n => n.id === id);
        if (notaEncontrada) {
          if (notaEncontrada.publica) {
            this.notaActual = notaEncontrada;
            this.tituloEditor = notaEncontrada.titulo;
            this.notaPrivadaBloqueada = false;
          } else {
            this.notaActual = null;
            this.notaPrivadaBloqueada = true;
          }
        } else {
          this.notaPrivadaBloqueada = true;
        }
        this.cargando = false;
      },
      error: () => { this.cargando = false; this.notaPrivadaBloqueada = true; }
    });
  }

  toggleModoOscuro() {
    this.modoOscuro = !this.modoOscuro;
    if (this.modoOscuro) {
      document.body.classList.add('dark-theme');
      localStorage.setItem('tema', 'dark');
    } else {
      document.body.classList.remove('dark-theme');
      localStorage.setItem('tema', 'light');
    }
  }

  cargarNotasDesdeServicio() {
    this.cargando = true;
    this.firebaseService.obtenerNotas().subscribe({
      next: (notas) => {
        this.listaNotas = notas;
        this.cargando = false;
      },
      error: (err) => { console.error(err); this.cargando = false; }
    });
  }

  seleccionarNota(nota: Nota) {
    if (this.esModoInvitado || this.propietarioBloqueado) return;
    this.notaActual = nota;
    this.tituloEditor = nota.titulo;
    
    setTimeout(() => {
      if (this.editorRef) {
        this.editorRef.nativeElement.innerHTML = nota.contenido;
      }
    }, 10);
  }

  nuevaNota() {
    if (this.esModoInvitado || this.propietarioBloqueado) return;
    const nueva: Nota = {
      titulo: 'Nueva Nota',
      contenido: '',
      fechaCreacion: new Date().toISOString(),
      fechaActualizacion: new Date().toISOString(),
      categoria: 'General',
      publica: false,
      historial: [{ fecha: new Date().toLocaleTimeString(), accion: 'Nota creada' }]
    };

    this.cargando = true;
    this.firebaseService.crearNota(nueva).subscribe({
      next: (idGenerado) => {
        nueva.id = idGenerado;
        this.listaNotas.unshift(nueva);
        this.seleccionarNota(nueva);
        this.cargando = false;
      },
      error: (err) => { console.error(err); this.cargando = false; }
    });
  }

  onTextoModificado(event: any) {
    if (this.esModoInvitado || this.propietarioBloqueado) return;
    if (this.notaActual) {
      this.notaActual.contenido = event.target.innerHTML;
      this.planificarAutosave();
    }
  }

  onCambioContenido() {
    if (this.esModoInvitado || this.propietarioBloqueado) return;
    if (this.notaActual) {
      this.notaActual.titulo = this.tituloEditor;
      this.planificarAutosave();
    }
  }

  planificarAutosave() {
    if (this.timeoutAutosave) {
      clearTimeout(this.timeoutAutosave);
    }
    this.timeoutAutosave = setTimeout(() => {
      this.ejecutarGuardadoSilencioso();
    }, 2000); 
  }

  ejecutarGuardadoSilencioso() {
    if (this.notaActual && this.notaActual.id) {
      this.notaActual.fechaActualizacion = new Date().toISOString();
      this.registrarHistorial('Guardado automático');
      this.firebaseService.actualizarNota(this.notaActual.id, this.notaActual).subscribe();
    }
  }

  registrarHistorial(accion: string) {
    if (this.notaActual) {
      if (!this.notaActual.historial) this.notaActual.historial = [];
      this.notaActual.historial.push({
        fecha: new Date().toLocaleTimeString(),
        accion: accion
      });
    }
  }

  insertarMarkdown(tipo: string) {
    if (this.esModoInvitado || !this.notaActual || this.propietarioBloqueado) return;
    let marca = '';
    if (tipo === 'h1') marca = '# ';
    if (tipo === 'h2') marca = '## ';
    if (tipo === 'code') marca = '`';
    
    document.execCommand('insertText', false, marca);
  }

  compartirNota() {
    if (!this.notaActual) return;
    this.notaActual.publica = !this.notaActual.publica;
    this.registrarHistorial(this.notaActual.publica ? 'Nota publicada' : 'Nota privada');
    
    if (this.notaActual.id) {
      this.notaActual.fechaActualizacion = new Date().toISOString();
      this.firebaseService.actualizarNota(this.notaActual.id, this.notaActual).subscribe({
        next: () => {
          if (this.notaActual?.publica) {
            const urlPublica = `${window.location.origin}/share/${this.notaActual.id}`;
            navigator.clipboard.writeText(urlPublica);
            alert(`¡Nota pública! Enlace copiado al portapapeles:\n${urlPublica}`);
          } else {
            alert('La nota ahora es privada. Los accesos han sido revocados.');
          }
        }
      });
    }
  }

  get notasFiltradas(): Nota[] {
    if (!this.filtroCategoria) return this.listaNotas;
    return this.listaNotas.filter(n => n.categoria?.toLowerCase() === this.filtroCategoria.toLowerCase());
  }

  draggedIndex: number = -1;
  onDragStart(index: number) { this.draggedIndex = index; }
  onDragOver(event: any) { event.preventDefault(); }
  onDrop(targetIndex: number) {
    if (this.draggedIndex > -1 && this.draggedIndex !== targetIndex) {
      const itemMover = this.listaNotas.splice(this.draggedIndex, 1)[0];
      this.listaNotas.splice(targetIndex, 0, itemMover);
    }
    this.draggedIndex = -1;
  }

  ejecutarComando(comando: string) {
    if (this.esModoInvitado || this.propietarioBloqueado) return;
    document.execCommand(comando, false, '');
  }

  cambiarAtributo(comando: string, event: Event) {
    if (this.esModoInvitado || this.propietarioBloqueado) return;
    const selectElement = event.target as HTMLSelectElement;
    document.execCommand(comando, false, selectElement.value);
  }

  exportarAPDF() {
    if (!this.notaActual) return;
    const elementoHTML = this.editorRef?.nativeElement || document.querySelector('.editor-editable');
    if (!elementoHTML) return;
    const opciones = {
      margin: 15,
      filename: `${this.notaActual.titulo || 'nota'}.pdf`,
      html2canvas: { scale: 2 },
      jsPDF: { unit: 'mm', format: 'letter', orientation: 'portrait' }
    };
    html2pdf().from(elementoHTML).set(opciones as any).save();
  }

  guardarNotaManual() {
    if (this.notaActual && this.notaActual.id) {
      this.cargando = true;
      this.notaActual.fechaActualizacion = new Date().toISOString();
      this.registrarHistorial('Guardado manual por usuario');

      this.firebaseService.actualizarNota(this.notaActual.id, this.notaActual).subscribe({
        next: () => {
          alert('¡Sincronizado manualmente en Firebase Realtime Database! 🚀');
          this.cargarNotasDesdeServicio();
        },
        error: () => { this.cargando = false; }
      });
    }
  }

  confirmarEliminacion(event: Event, id: string) {
    event.stopPropagation();
    if (confirm('¿Estás completamente segura de que deseas eliminar esta nota de Firebase?')) {
      this.cargando = true;
      this.firebaseService.eliminarNota(id).subscribe({
        next: () => {
          this.listaNotas = this.listaNotas.filter(n => n.id !== id);
          if (this.notaActual?.id === id) {
            this.notaActual = null;
            this.tituloEditor = '';
          }
          this.cargando = false;
        },
        error: () => { this.cargando = false; }
      });
    }
  }
}