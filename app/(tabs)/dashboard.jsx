import React, { useState, useEffect } from 'react';
import { 
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert, 
  ActivityIndicator, Modal, TextInput, TouchableWithoutFeedback, Keyboard 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { API_BASE } from '../../config';
import * as ImagePicker from 'expo-image-picker';

export default function DashboardScreen() {
  const [plantas, setPlantas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [editing, setEditing] = useState(false);
  const [selectedPlanta, setSelectedPlanta] = useState(null);
  const [editFormData, setEditFormData] = useState({
    nombre_planta: '',
    imagen: '',
    ph: '',
    humedad: '',
    nivel_riesgo: 'bajo',
    tipo_plaga: ''
  });
  const [formData, setFormData] = useState({
    nombre_planta: '',
    imagen: '',
    ph: '',
    humedad: '',
    nivel_riesgo: 'bajo',
    tipo_plaga: ''
  });
  const [saving, setSaving] = useState(false);

  // NUEVOS ESTADOS para datos en tiempo real
  const [datosRealtime, setDatosRealtime] = useState({});
  const [alertasActivas, setAlertasActivas] = useState([]);
  const [cargandoRealtime, setCargandoRealtime] = useState(false);

  // Función para obtener plantas desde la API
  const fetchPlantas = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE}/plantas`);
      const data = await response.json();
      setPlantas(data);
    } catch (error) {
      console.error('Error fetching plantas:', error);
      Alert.alert('Error', 'No se pudieron cargar las plantas');
    } finally {
      setLoading(false);
    }
  };

  // Función para obtener datos en tiempo real de los sensores
  const obtenerDatosRealtime = async () => {
    try {
      setCargandoRealtime(true);
      const response = await fetch(`${API_BASE}/lecturas/ultima`);
      
      if (response.ok) {
        const datos = await response.json();
        setDatosRealtime(datos);
        
        // Verificar si hay alertas basadas en los datos reales
        verificarAlertasConDatosReales(datos);
      }
    } catch (error) {
      console.error('Error obteniendo datos en tiempo real:', error);
    } finally {
      setCargandoRealtime(false);
    }
  };

  // Función para verificar alertas comparando con datos reales
  const verificarAlertasConDatosReales = (datosReales) => {
    const nuevasAlertas = [];
    
    plantas.forEach(planta => {
      // Solo verificar si la planta tiene valores óptimos configurados
      if (planta.ph || planta.humedad) {
        
        // Verificar PH
        if (planta.ph && datosReales.ph) {
          const phOptimo = typeof planta.ph === 'object' ? 
            { min: planta.ph.min || 5.5, max: planta.ph.max || 7.0 } : 
            { min: Number(planta.ph) - 0.5, max: Number(planta.ph) + 0.5 };
          
          if (datosReales.ph > phOptimo.max) {
            nuevasAlertas.push({
              planta: planta.nombre_planta,
              tipo: 'ph_alto',
              mensaje: `PH alto (${datosReales.ph}) - Óptimo: ${phOptimo.max}`,
              severidad: 'media'
            });
          } else if (datosReales.ph < phOptimo.min) {
            nuevasAlertas.push({
              planta: planta.nombre_planta,
              tipo: 'ph_bajo', 
              mensaje: `PH bajo (${datosReales.ph}) - Óptimo: ${phOptimo.min}`,
              severidad: 'media'
            });
          }
        }
        
        // Verificar Humedad
        if (planta.humedad && datosReales.humedad) {
          const humedadOptima = typeof planta.humedad === 'object' ?
            { min: planta.humedad.min || 40, max: planta.humedad.max || 70 } :
            { min: Number(planta.humedad) - 10, max: Number(planta.humedad) + 10 };
          
          if (datosReales.humedad > humedadOptima.max) {
            nuevasAlertas.push({
              planta: planta.nombre_planta,
              tipo: 'humedad_alta',
              mensaje: `Humedad alta (${datosReales.humedad}%) - Óptimo: ${humedadOptima.max}%`,
              severidad: 'media'
            });
          } else if (datosReales.humedad < humedadOptima.min) {
            nuevasAlertas.push({
              planta: planta.nombre_planta,
              tipo: 'humedad_baja',
              mensaje: `Humedad baja (${datosReales.humedad}%) - Óptimo: ${humedadOptima.min}%`,
              severidad: 'alta'
            });
          }
        }
      }
    });
    
    setAlertasActivas(nuevasAlertas);
  };

  useEffect(() => {
    fetchPlantas();
  }, []);

  // Cargar datos en tiempo real cuando hay plantas
  useEffect(() => {
    if (plantas.length > 0) {
      obtenerDatosRealtime();
      
      // Actualizar cada 30 segundos
      const interval = setInterval(obtenerDatosRealtime, 30000);
      return () => clearInterval(interval);
    }
  }, [plantas]);

  // Función para abrir modal de detalle
  const openDetailModal = (planta) => {
    setSelectedPlanta(planta);
    setEditFormData({
      nombre_planta: planta.nombre_planta || '',
      imagen: planta.imagen || '',
      ph: planta.ph ? planta.ph.toString() : '',
      humedad: planta.humedad ? planta.humedad.toString() : '',
      nivel_riesgo: planta.nivel_riesgo || 'bajo',
      tipo_plaga: planta.tipo_plaga || ''
    });
    setDetailModalVisible(true);
    setEditing(false);
  };

  // Función para guardar nueva planta
  const guardarPlanta = async () => {
    if (!formData.nombre_planta.trim()) {
      Alert.alert('Error', 'El nombre de la planta es requerido');
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(`${API_BASE}/insertPlanta`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          nombre_planta: formData.nombre_planta,
          imagen: formData.imagen || null,
          ph: formData.ph ? parseFloat(formData.ph) : null,
          humedad: formData.humedad ? parseFloat(formData.humedad) : null,
          nivel_riesgo: formData.nivel_riesgo,
          tipo_plaga: formData.tipo_plaga || null
        }),
      });

      if (response.ok) {
        Alert.alert('Éxito', 'Planta agregada correctamente');
        setModalVisible(false);
        resetForm();
        fetchPlantas();
      } else {
        throw new Error('Error en la respuesta del servidor');
      }
    } catch (error) {
      console.error('Error guardando planta:', error);
      Alert.alert('Error', 'No se pudo agregar la planta');
    } finally {
      setSaving(false);
    }
  };

  // Función para actualizar planta
  const actualizarPlanta = async () => {
    if (!editFormData.nombre_planta.trim()) {
      Alert.alert('Error', 'El nombre de la planta es requerido');
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(`${API_BASE}/plantas/${selectedPlanta.id_planta}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          nombre_planta: editFormData.nombre_planta,
          imagen: editFormData.imagen || null,
          ph: editFormData.ph ? parseFloat(editFormData.ph) : null,
          humedad: editFormData.humedad ? parseFloat(editFormData.humedad) : null,
          nivel_riesgo: editFormData.nivel_riesgo,
          tipo_plaga: editFormData.tipo_plaga || null
        }),
      });

      if (response.ok) {
        Alert.alert('Éxito', 'Planta actualizada correctamente');
        setEditing(false);
        fetchPlantas();
      } else {
        throw new Error('Error en la respuesta del servidor');
      }
    } catch (error) {
      console.error('Error actualizando planta:', error);
      Alert.alert('Error', 'No se pudo actualizar la planta');
    } finally {
      setSaving(false);
    }
  };

  // Función para eliminar planta
  const eliminarPlanta = () => {
    Alert.alert(
      'Eliminar Planta',
      `¿Estás seguro de que quieres eliminar "${selectedPlanta.nombre_planta}"?`,
      [
        {
          text: 'Cancelar',
          style: 'cancel',
        },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              const response = await fetch(`${API_BASE}/plantas/${selectedPlanta.id_planta}`, {
                method: 'DELETE',
              });

              if (response.ok) {
                Alert.alert('Éxito', 'Planta eliminada correctamente');
                setDetailModalVisible(false);
                fetchPlantas();
              } else {
                throw new Error('Error en la respuesta del servidor');
              }
            } catch (error) {
              console.error('Error eliminando planta:', error);
              Alert.alert('Error', 'No se pudo eliminar la planta');
            }
          },
        },
      ]
    );
  };

  const resetForm = () => {
    setFormData({
      nombre_planta: '',
      imagen: '',
      ph: '',
      humedad: '',
      nivel_riesgo: 'bajo',
      tipo_plaga: ''
    });
  };

  const handleAgregarPlanta = () => {
    setModalVisible(true);
  };

  const getColorSalud = (nivelRiesgo) => {
    switch (nivelRiesgo?.toLowerCase()) {
      case 'bajo': return '#4CAF50';
      case 'medio': return '#FF9800';
      case 'alto': return '#F44336';
      default: return '#9E9E9E';
    }
  };

  const generarDatosPlanta = (planta) => {
    const datos = [];
    
    // Datos de la planta (configuración manual)
    if (planta.ph) {
      const phOptimo = typeof planta.ph === 'object' ? 
        `${planta.ph.min}-${planta.ph.max}` : planta.ph;
      datos.push(`pH óptimo: ${phOptimo}`);
    }
    
    if (planta.humedad) {
      const humedadOptima = typeof planta.humedad === 'object' ?
        `${planta.humedad.min}-${planta.humedad.max}%` : `${planta.humedad}%`;
      datos.push(`Humedad óptima: ${humedadOptima}`);
    }
    
    // Datos en tiempo real (si existen)
    if (datosRealtime.ph && datosRealtime.humedad) {
      datos.push(`🌡️ Actual: pH ${datosRealtime.ph}, Hum ${datosRealtime.humedad}%`);
    }
    
    if (planta.tipo_plaga) {
      datos.push(`Plaga: ${planta.tipo_plaga}`);
    }
    
    if (datos.length === 0) {
      datos.push('Configura los parámetros óptimos');
    }
    
    return datos;
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text style={styles.loadingText}>Cargando plantas...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollView}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.title}>Hola 👋</Text>
              <Text style={styles.subtitle}>Bienvenido a tu huerto inteligente</Text>
            </View>
            <TouchableOpacity 
              style={styles.refreshButton}
              onPress={obtenerDatosRealtime}
              disabled={cargandoRealtime}
            >
              <Ionicons 
                name="refresh" 
                size={20} 
                color={cargandoRealtime ? '#CCC' : '#2d5a2d'} 
              />
            </TouchableOpacity>
          </View>
          
          {/* Indicador de datos en tiempo real */}
          {datosRealtime.temperature && (
            <View style={styles.realtimeIndicator}>
              <Text style={styles.realtimeText}>
                📊 En tiempo real: {datosRealtime.temperature}°C, {datosRealtime.humedad}% humedad, pH {datosRealtime.ph}
              </Text>
            </View>
          )}
        </View>

        {/* Lista de Plantas */}
        <Text style={styles.sectionTitle}>
          Mis Plantas {plantas.length > 0 && `(${plantas.length})`}
        </Text>
        
        {plantas.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="leaf-outline" size={64} color="#9E9E9E" />
            <Text style={styles.emptyStateText}>No hay plantas registradas</Text>
            <Text style={styles.emptyStateSubtext}>
              Presiona el botón + para agregar tu primera planta
            </Text>
          </View>
        ) : (
          plantas.map((planta) => {
            const tieneAlerta = alertasActivas.some(alerta => alerta.planta === planta.nombre_planta);
            
            return (
              <TouchableOpacity 
                key={planta.id_planta} 
                style={[
                  styles.plantaCard,
                  tieneAlerta && styles.plantaConAlerta
                ]}
                onPress={() => openDetailModal(planta)}
              >
                <View style={styles.plantaHeader}>
                  <Text style={styles.plantaNombre}>
                    {planta.nombre_planta || `Planta ${planta.id_planta}`}
                  </Text>
                  <View style={styles.indicadoresHeader}>
                    {tieneAlerta && (
                      <Ionicons name="warning" size={16} color="#FF6B6B" style={styles.alertaIcon} />
                    )}
                    {datosRealtime.temperature && (
                      <Text style={styles.tempIndicator}>🌡️ {datosRealtime.temperature}°C</Text>
                    )}
                    <View style={[
                      styles.saludIndicator, 
                      { backgroundColor: getColorSalud(planta.nivel_riesgo) }
                    ]} />
                  </View>
                </View>
                
                {generarDatosPlanta(planta).map((dato, index) => (
                  <Text key={index} style={styles.datoText}>• {dato}</Text>
                ))}
                
                {/* Mostrar alertas específicas para esta planta */}
                {alertasActivas
                  .filter(alerta => alerta.planta === planta.nombre_planta)
                  .map((alerta, index) => (
                    <Text key={index} style={styles.alertaTexto}>
                      ⚠️ {alerta.mensaje}
                    </Text>
                  ))
                }
                
                {planta.nivel_riesgo && (
                  <Text style={[
                    styles.riesgoText,
                    { color: getColorSalud(planta.nivel_riesgo) }
                  ]}>
                    Riesgo: {planta.nivel_riesgo}
                  </Text>
                )}
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      {/* Modal para Agregar Planta */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={styles.modalContainer}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Agregar Nueva Planta</Text>
                <TouchableOpacity 
                  onPress={() => setModalVisible(false)}
                  style={styles.closeButton}
                >
                  <Ionicons name="close" size={24} color="#666" />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.formContainer}>
                {/* Nombre de la Planta */}
                <Text style={styles.label}>Nombre de la Planta *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ej: Tomates, Lechugas, etc."
                  value={formData.nombre_planta}
                  onChangeText={(text) => setFormData({...formData, nombre_planta: text})}
                />

                {/* URL de Imagen */}
                <Text style={styles.label}>URL de Imagen (opcional)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="https://ejemplo.com/imagen.jpg"
                  value={formData.imagen}
                  onChangeText={(text) => setFormData({...formData, imagen: text})}
                />

                {/* Nivel de Riesgo */}
                <Text style={styles.label}>Nivel de Riesgo</Text>
                <View style={styles.radioGroup}>
                  {['bajo', 'medio', 'alto'].map((riesgo) => (
                    <TouchableOpacity
                      key={riesgo}
                      style={styles.radioOption}
                      onPress={() => setFormData({...formData, nivel_riesgo: riesgo})}
                    >
                      <View style={styles.radioCircle}>
                        {formData.nivel_riesgo === riesgo && (
                          <View style={styles.radioSelected} />
                        )}
                      </View>
                      <Text style={styles.radioText}>
                        {riesgo.charAt(0).toUpperCase() + riesgo.slice(1)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* pH */}
                <Text style={styles.label}>pH (opcional)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ej: 6.5"
                  keyboardType="decimal-pad"
                  value={formData.ph}
                  onChangeText={(text) => setFormData({...formData, ph: text})}
                />

                {/* Humedad */}
                <Text style={styles.label}>Humedad % (opcional)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ej: 65.5"
                  keyboardType="decimal-pad"
                  value={formData.humedad}
                  onChangeText={(text) => setFormData({...formData, humedad: text})}
                />

                {/* Tipo de Plaga */}
                <Text style={styles.label}>Tipo de Plaga (opcional)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ej: Pulgones, Oídio, etc."
                  value={formData.tipo_plaga}
                  onChangeText={(text) => setFormData({...formData, tipo_plaga: text})}
                />
              </ScrollView>

              {/* Botones del Modal */}
              <View style={styles.modalButtons}>
                <TouchableOpacity 
                  style={[styles.button, styles.cancelButton]}
                  onPress={() => setModalVisible(false)}
                  disabled={saving}
                >
                  <Text style={styles.cancelButtonText}>Cancelar</Text>
                </TouchableOpacity>
                
                <TouchableOpacity 
                  style={[styles.button, styles.saveButton, saving && styles.disabledButton]}
                  onPress={guardarPlanta}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color="white" />
                  ) : (
                    <Text style={styles.saveButtonText}>Guardar Planta</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Modal de Detalle de Planta */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={detailModalVisible}
        onRequestClose={() => setDetailModalVisible(false)}
      >
        <View style={styles.modalContainer}>
          <View style={[styles.modalContent, styles.detailModalContent]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editing ? 'Editar Planta' : 'Detalles de Planta'}
              </Text>
              <TouchableOpacity 
                onPress={() => {
                  if (editing) {
                    setEditing(false);
                    setEditFormData({
                      nombre_planta: selectedPlanta.nombre_planta || '',
                      imagen: selectedPlanta.imagen || '',
                      ph: selectedPlanta.ph ? selectedPlanta.ph.toString() : '',
                      humedad: selectedPlanta.humedad ? selectedPlanta.humedad.toString() : '',
                      nivel_riesgo: selectedPlanta.nivel_riesgo || 'bajo',
                      tipo_plaga: selectedPlanta.tipo_plaga || ''
                    });
                  } else {
                    setDetailModalVisible(false);
                  }
                }}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.formContainer}>
              {editing ? (
                // Formulario de edición
                <>
                  <Text style={styles.label}>Nombre de la Planta *</Text>
                  <TextInput
                    style={styles.input}
                    value={editFormData.nombre_planta}
                    onChangeText={(text) => setEditFormData({...editFormData, nombre_planta: text})}
                  />

                  <Text style={styles.label}>URL de Imagen (opcional)</Text>
                  <TextInput
                    style={styles.input}
                    value={editFormData.imagen}
                    onChangeText={(text) => setEditFormData({...editFormData, imagen: text})}
                  />

                  <Text style={styles.label}>Nivel de Riesgo</Text>
                  <View style={styles.radioGroup}>
                    {['bajo', 'medio', 'alto'].map((riesgo) => (
                      <TouchableOpacity
                        key={riesgo}
                        style={styles.radioOption}
                        onPress={() => setEditFormData({...editFormData, nivel_riesgo: riesgo})}
                      >
                        <View style={styles.radioCircle}>
                          {editFormData.nivel_riesgo === riesgo && (
                            <View style={styles.radioSelected} />
                          )}
                        </View>
                        <Text style={styles.radioText}>
                          {riesgo.charAt(0).toUpperCase() + riesgo.slice(1)}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <Text style={styles.label}>pH (opcional)</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="decimal-pad"
                    value={editFormData.ph}
                    onChangeText={(text) => setEditFormData({...editFormData, ph: text})}
                  />

                  <Text style={styles.label}>Humedad % (opcional)</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="decimal-pad"
                    value={editFormData.humedad}
                    onChangeText={(text) => setEditFormData({...editFormData, humedad: text})}
                  />

                  <Text style={styles.label}>Tipo de Plaga (opcional)</Text>
                  <TextInput
                    style={styles.input}
                    value={editFormData.tipo_plaga}
                    onChangeText={(text) => setEditFormData({...editFormData, tipo_plaga: text})}
                  />
                </>
              ) : (
                // Vista de solo lectura
                <>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Nombre:</Text>
                    <Text style={styles.detailValue}>{selectedPlanta?.nombre_planta}</Text>
                  </View>
                  
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Nivel de Riesgo:</Text>
                    <View style={styles.riskBadge}>
                      <Text style={[
                        styles.riskText,
                        { color: getColorSalud(selectedPlanta?.nivel_riesgo) }
                      ]}>
                        {selectedPlanta?.nivel_riesgo || 'No especificado'}
                      </Text>
                    </View>
                  </View>

                  {selectedPlanta?.ph && (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>pH:</Text>
                      <Text style={styles.detailValue}>{selectedPlanta.ph}</Text>
                    </View>
                  )}

                  {selectedPlanta?.humedad && (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Humedad:</Text>
                      <Text style={styles.detailValue}>{selectedPlanta.humedad}%</Text>
                    </View>
                  )}

                  {selectedPlanta?.tipo_plaga && (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Tipo de Plaga:</Text>
                      <Text style={styles.detailValue}>{selectedPlanta.tipo_plaga}</Text>
                    </View>
                  )}

                  {selectedPlanta?.imagen && (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Imagen:</Text>
                      <Text style={[styles.detailValue, styles.urlText]} numberOfLines={1}>
                        {selectedPlanta.imagen}
                      </Text>
                    </View>
                  )}

                  {/* Datos en tiempo real en el modal de detalle */}
                  {datosRealtime.temperature && (
                    <View style={styles.realtimeSection}>
                      <Text style={styles.realtimeSectionTitle}>📊 Datos en Tiempo Real</Text>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Temperatura:</Text>
                        <Text style={styles.detailValue}>{datosRealtime.temperature}°C</Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Humedad:</Text>
                        <Text style={styles.detailValue}>{datosRealtime.humedad}%</Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>pH:</Text>
                        <Text style={styles.detailValue}>{datosRealtime.ph}</Text>
                      </View>
                    </View>
                  )}
                </>
              )}
            </ScrollView>

            {/* Botones del Modal de Detalle */}
            <View style={styles.modalButtons}>
              {!editing ? (
                <>
                  <TouchableOpacity 
                    style={[styles.button, styles.editButton]}
                    onPress={() => setEditing(true)}
                  >
                    <Ionicons name="create-outline" size={18} color="white" />
                    <Text style={styles.editButtonText}> Editar</Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity 
                    style={[styles.button, styles.deleteButton]}
                    onPress={eliminarPlanta}
                  >
                    <Ionicons name="trash-outline" size={18} color="white" />
                    <Text style={styles.deleteButtonText}> Eliminar</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <TouchableOpacity 
                    style={[styles.button, styles.cancelButton]}
                    onPress={() => setEditing(false)}
                    disabled={saving}
                  >
                    <Text style={styles.cancelButtonText}>Cancelar</Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity 
                    style={[styles.button, styles.saveButton, saving && styles.disabledButton]}
                    onPress={actualizarPlanta}
                    disabled={saving}
                  >
                    {saving ? (
                      <ActivityIndicator size="small" color="white" />
                    ) : (
                      <Text style={styles.saveButtonText}>Guardar</Text>
                    )}
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>
        </View>
      </Modal>

      {/* Botón Flotante */}
      <TouchableOpacity style={styles.fab} onPress={handleAgregarPlanta}>
        <Ionicons name="add" size={28} color="white" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  scrollView: {
    flex: 1,
    padding: 16,
  },
  header: {
    marginBottom: 24,
    marginTop: 50,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#2d5a2d',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
  },
  refreshButton: {
    padding: 8,
    backgroundColor: '#F0F7F0',
    borderRadius: 8,
  },
  realtimeIndicator: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#E8F5E8',
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#4CAF50',
  },
  realtimeText: {
    fontSize: 14,
    color: '#2d5a2d',
    fontWeight: '500',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2d5a2d',
    marginBottom: 16,
  },
  plantaCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  plantaConAlerta: {
    borderLeftWidth: 4,
    borderLeftColor: '#FF6B6B',
    backgroundColor: '#FFF9F9',
  },
  plantaHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  plantaNombre: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2d5a2d',
    flex: 1,
  },
  indicadoresHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  alertaIcon: {
    marginRight: 4,
  },
  tempIndicator: {
    fontSize: 12,
    color: '#666',
  },
  saludIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  datoText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
    marginLeft: 8,
  },
  alertaTexto: {
    fontSize: 12,
    color: '#FF6B6B',
    fontWeight: '500',
    marginTop: 4,
    marginLeft: 8,
    fontStyle: 'italic',
  },
  riesgoText: {
    fontSize: 12,
    fontWeight: 'bold',
    marginTop: 8,
    marginLeft: 8,
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    backgroundColor: '#4CAF50',
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
  },
  emptyStateText: {
    fontSize: 18,
    color: '#666',
    marginTop: 16,
    textAlign: 'center',
  },
  emptyStateSubtext: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
    textAlign: 'center',
  },
  // Estilos del Modal
  modalContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    padding: 20,
  },
  modalContent: {
    backgroundColor: 'white',
    borderRadius: 16,
    width: '100%',
    maxHeight: '80%',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2d5a2d',
  },
  closeButton: {
    padding: 4,
  },
  formContainer: {
    maxHeight: 400,
    padding: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
    marginTop: 16,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#f9f9f9',
  },
  radioGroup: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 8,
  },
  radioOption: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  radioSelected: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#4CAF50',
  },
  radioText: {
    fontSize: 14,
    color: '#333',
  },
  modalButtons: {
    flexDirection: 'row',
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    gap: 12,
  },
  button: {
    flex: 1,
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#ddd',
  },
  saveButton: {
    backgroundColor: '#4CAF50',
  },
  disabledButton: {
    backgroundColor: '#a5d6a7',
  },
  cancelButtonText: {
    color: '#666',
    fontSize: 16,
    fontWeight: '600',
  },
  saveButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  detailModalContent: {
    backgroundColor: 'white',
    borderRadius: 16,
    width: '100%',
    maxHeight: '85%',
    elevation: 5,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  detailLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    flex: 1,
  },
  detailValue: {
    fontSize: 16,
    color: '#666',
    flex: 2,
    textAlign: 'right',
  },
  riskBadge: {
    backgroundColor: '#f5f5f5',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  riskText: {
    fontSize: 14,
    fontWeight: '600',
  },
  urlText: {
    fontSize: 12,
    color: '#0066cc',
  },
  realtimeSection: {
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  realtimeSectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2d5a2d',
    marginBottom: 12,
  },
  editButton: {
    backgroundColor: '#93BFC7',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  editButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  deleteButton: {
    backgroundColor: '#F44336',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  }
});