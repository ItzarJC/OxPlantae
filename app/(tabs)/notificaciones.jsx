import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  ScrollView, 
  StyleSheet, 
  TouchableOpacity, 
  Alert, 
  RefreshControl,
  AppState,
  Platform,
  BackHandler
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Swipeable } from 'react-native-gesture-handler';
import { 
  registerForPushNotificationsAsync, 
  sendLocalNotification, 
  setupNotificationListeners,
  checkNotificationPermissions,
  sendTestNotification,
  checkAndNotifyUnreadAlerts 
} from '../../lib/notifications';

export default function NotificacionesScreen({ navigation }) {
  const [alertas, setAlertas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [hasNotificationPermission, setHasNotificationPermission] = useState(false);
  const [notificationEnabled, setNotificationEnabled] = useState(true);
  const API_BASE = 'https://oxplantae-server-109530859386.us-central1.run.app';
  
  const swipeableRefs = useRef({});
  const appState = useRef(AppState.currentState);
  const lastNotifiedRef = useRef({}); // Cache de alertas ya notificadas
  const checkIntervalRef = useRef(null);
  const isFirstLoad = useRef(true);

  useEffect(() => {
    // Configurar notificaciones
    const setupNotifications = async () => {
      try {
        // Verificar permisos
        const hasPermission = await checkNotificationPermissions();
        setHasNotificationPermission(hasPermission);
        
        if (!hasPermission) {
          const token = await registerForPushNotificationsAsync();
          if (token) {
            console.log('Token registrado para Expo Go:', token);
            setHasNotificationPermission(true);
          }
        }
        
        // Configurar listeners
        const cleanup = setupNotificationListeners(navigation);
        return cleanup;
      } catch (error) {
        console.error('Error configurando notificaciones:', error);
      }
    };

    setupNotifications();
    
    // Cargar alertas iniciales
    cargarAlertas();
    
    // Configurar intervalo para revisar nuevas alertas (cada 15 segundos)
    checkIntervalRef.current = setInterval(() => {
      if (notificationEnabled) {
        cargarAlertas();
      }
    }, 15000);
    
    // Listener para cambios en el estado de la app
    const subscription = AppState.addEventListener('change', handleAppStateChange);
    
    // Listener para botón de back en Android
    const backHandler = BackHandler.addEventListener('hardwareBackPress', handleBackPress);
    
    return () => {
      if (checkIntervalRef.current) {
        clearInterval(checkIntervalRef.current);
      }
      subscription.remove();
      backHandler.remove();
    };
  }, []);

  // Verificar y enviar notificaciones cuando se actualizan las alertas
  useEffect(() => {
    if (alertas.length > 0 && notificationEnabled) {
      checkAndNotifyUnreadAlerts(alertas, lastNotifiedRef);
    }
  }, [alertas, notificationEnabled]);

  const handleAppStateChange = (nextAppState) => {
    console.log('App state changed:', appState.current, '->', nextAppState);
    
    if (appState.current.match(/inactive|background/) && nextAppState === 'active') {
      // App se volvió activa, recargar alertas inmediatamente
      cargarAlertas();
    }
    
    if (nextAppState === 'background') {
      // Cuando la app va a segundo plano, pausar verificaciones frecuentes
      if (checkIntervalRef.current) {
        clearInterval(checkIntervalRef.current);
        checkIntervalRef.current = null;
      }
    } else if (nextAppState === 'active') {
      // Cuando la app vuelve a primer plano, reanudar verificaciones
      if (!checkIntervalRef.current && notificationEnabled) {
        checkIntervalRef.current = setInterval(() => {
          cargarAlertas();
        }, 15000);
      }
    }
    
    appState.current = nextAppState;
  };

  const handleBackPress = () => {
    // Manejar el botón de back si es necesario
    return false;
  };

  const cargarAlertas = async () => {
    try {
      console.log('🔄 Cargando alertas...');
      const response = await fetch(`${API_BASE}/alertas`);
      
      if (!response.ok) {
        throw new Error(`Error: ${response.status}`);
      }
      
      const alertasReales = await response.json();
      
      const alertasTransformadas = alertasReales.map(alerta => {
        const fecha = alerta.fecha || 
                     (alerta.timestamp ? formatDate(alerta.timestamp) : 
                     formatDate(new Date()));
        
        return {
          id: alerta.id,
          tipo: obtenerTipoAlerta(alerta),
          mensaje: obtenerMensajeAlerta(alerta),
          fecha: fecha,
          leida: alerta.read || alerta.leida || false,
          timestamp: alerta.timestamp || new Date().toISOString(),
          rawData: alerta
        };
      }).sort((a, b) => {
        // Ordenar por fecha (más reciente primero)
        const dateA = new Date(a.timestamp || a.fecha);
        const dateB = new Date(b.timestamp || b.fecha);
        return dateB - dateA;
      });
      
      console.log(`✅ ${alertasTransformadas.length} alertas cargadas`);
      
      // Si es la primera carga, marcar todas como ya notificadas para evitar spam
      if (isFirstLoad.current) {
        alertasTransformadas.forEach(alerta => {
          if (!alerta.leida) {
            lastNotifiedRef.current[`notified_${alerta.id}`] = true;
          }
        });
        isFirstLoad.current = false;
      }
      
      setAlertas(alertasTransformadas);
      
    } catch (error) {
      console.error('Error cargando alertas:', error);
      
      // Datos de ejemplo si hay error
      const alertasEjemplo = [
        {
          id: `ejemplo_${Date.now()}_1`,
          tipo: '🚨 Movimiento Detectado',
          mensaje: 'Se ha detectado movimiento en el invernadero',
          fecha: formatDate(new Date()),
          leida: false,
          timestamp: new Date().toISOString()
        },
        {
          id: `ejemplo_${Date.now()}_2`,
          tipo: '🌡️ Alerta de Temperatura',
          mensaje: 'Temperatura alta detectada: 35°C',
          fecha: formatDate(new Date(Date.now() - 3600000)), // 1 hora atrás
          leida: true,
          timestamp: new Date(Date.now() - 3600000).toISOString()
        },
        {
          id: `ejemplo_${Date.now()}_3`,
          tipo: '💧 Alerta de Humedad',
          mensaje: 'Humedad baja: 40%',
          fecha: formatDate(new Date(Date.now() - 7200000)), // 2 horas atrás
          leida: false,
          timestamp: new Date(Date.now() - 7200000).toISOString()
        }
      ];
      
      setAlertas(alertasEjemplo);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const formatDate = (dateInput) => {
    try {
      const date = new Date(dateInput);
      const now = new Date();
      const diffMs = now - date;
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMs / 3600000);
      const diffDays = Math.floor(diffMs / 86400000);

      if (diffMins < 1) return 'Justo ahora';
      if (diffMins < 60) return `Hace ${diffMins} min`;
      if (diffHours < 24) return `Hace ${diffHours} h`;
      if (diffDays < 7) return `Hace ${diffDays} días`;
      
      return date.toLocaleDateString('es-ES', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (error) {
      return 'Fecha desconocida';
    }
  };

  const obtenerTipoAlerta = (alerta) => {
    if (alerta.tipo === 'movimiento') return '🚨 Movimiento Detectado';
    if (alerta.type === 'temperatura_alta') return '🌡️ Temperatura Alta';
    if (alerta.type === 'temperatura_baja') return '🌡️ Temperatura Baja';
    if (alerta.type === 'ph_alto') return '⚗️ PH Alto';
    if (alerta.type === 'ph_bajo') return '⚗️ PH Bajo';
    if (alerta.type === 'humedad_alta') return '💧 Humedad Alta';
    if (alerta.type === 'humedad_baja') return '💧 Humedad Baja';
    return '⚠️ Alerta del Sistema';
  };

  const obtenerMensajeAlerta = (alerta) => {
    if (alerta.message) return alerta.message;
    if (alerta.mensaje) return alerta.mensaje;
    if (alerta.type === 'temperatura_alta') return 'Temperatura por encima del límite';
    if (alerta.type === 'temperatura_baja') return 'Temperatura por debajo del límite';
    if (alerta.type === 'ph_alto') return 'Nivel de PH demasiado alto';
    if (alerta.type === 'ph_bajo') return 'Nivel de PH demasiado bajo';
    if (alerta.type === 'humedad_alta') return 'Humedad por encima del límite';
    if (alerta.type === 'humedad_baja') return 'Humedad por debajo del límite';
    return 'Nueva alerta del sistema';
  };

  const marcarComoLeida = async (alertaId) => {
    try {
      const response = await fetch(`${API_BASE}/alertas/${alertaId}/read`, {
        method: 'PUT',
      });
      
      if (response.ok) {
        setAlertas(prevAlertas => 
          prevAlertas.map(alerta => 
            alerta.id === alertaId ? { ...alerta, leida: true } : alerta
          )
        );
        
        // Remover del cache de notificaciones
        delete lastNotifiedRef.current[`notified_${alertaId}`];
        
        if (swipeableRefs.current[alertaId]) {
          swipeableRefs.current[alertaId].close();
        }
        
        Alert.alert('✅ Listo', 'Alerta marcada como leída');
      }
    } catch (error) {
      console.error('Error:', error);
      // Marcar localmente si falla la API
      setAlertas(prevAlertas => 
        prevAlertas.map(alerta => 
          alerta.id === alertaId ? { ...alerta, leida: true } : alerta
        )
      );
      delete lastNotifiedRef.current[`notified_${alertaId}`];
    }
  };

  const eliminarAlerta = async (alertaId) => {
    setAlertas(prevAlertas => 
      prevAlertas.filter(alerta => alerta.id !== alertaId)
    );
    
    // Limpiar referencias
    delete swipeableRefs.current[alertaId];
    delete lastNotifiedRef.current[`notified_${alertaId}`];
    
    Alert.alert('🗑️ Eliminada', 'Alerta eliminada correctamente');
  };

  const confirmarEliminacion = (alertaId) => {
    Alert.alert(
      'Eliminar alerta',
      '¿Estás seguro que deseas eliminar esta alerta?',
      [
        { 
          text: 'Cancelar', 
          style: 'cancel',
          onPress: () => {
            if (swipeableRefs.current[alertaId]) {
              swipeableRefs.current[alertaId].close();
            }
          }
        },
        { 
          text: 'Eliminar', 
          onPress: () => eliminarAlerta(alertaId), 
          style: 'destructive' 
        }
      ]
    );
  };

  const onRefresh = () => {
    setRefreshing(true);
    cargarAlertas();
  };

  const pruebaNotificacion = async () => {
    try {
      await sendTestNotification();
      Alert.alert(
        '✅ Notificación enviada',
        'Revisa la bandeja de notificaciones de tu dispositivo',
        [{ text: 'OK' }]
      );
    } catch (error) {
      Alert.alert(
        '❌ Error',
        'No se pudo enviar la notificación',
        [{ text: 'OK' }]
      );
    }
  };

  const solicitarPermisos = async () => {
    try {
      const token = await registerForPushNotificationsAsync();
      if (token) {
        setHasNotificationPermission(true);
        Alert.alert(
          '✅ Permisos concedidos',
          'Las notificaciones están ahora activadas',
          [{ text: 'OK' }]
        );
      }
    } catch (error) {
      Alert.alert(
        '❌ Error',
        'No se pudieron obtener los permisos',
        [{ text: 'OK' }]
      );
    }
  };

  const toggleNotificationEnabled = () => {
    const newState = !notificationEnabled;
    setNotificationEnabled(newState);
    
    if (newState) {
      // Activar intervalo
      if (!checkIntervalRef.current) {
        checkIntervalRef.current = setInterval(() => {
          cargarAlertas();
        }, 15000);
      }
      Alert.alert('🔔 Activado', 'Las notificaciones automáticas están ACTIVADAS');
    } else {
      // Desactivar intervalo
      if (checkIntervalRef.current) {
        clearInterval(checkIntervalRef.current);
        checkIntervalRef.current = null;
      }
      Alert.alert('🔕 Desactivado', 'Las notificaciones automáticas están DESACTIVADAS');
    }
  };

  const simularNuevaAlerta = () => {
    const tipos = [
      '🚨 Movimiento Detectado',
      '🌡️ Temperatura Alta',
      '💧 Humedad Baja',
      '⚗️ PH Alto'
    ];
    
    const mensajes = [
      'Movimiento detectado en la zona norte del invernadero',
      'Temperatura crítica: 38°C detectada',
      'Humedad por debajo del 45%',
      'Nivel de PH fuera de rango: 8.2'
    ];
    
    const randomIndex = Math.floor(Math.random() * tipos.length);
    const nuevaAlerta = {
      id: `simulada_${Date.now()}`,
      tipo: tipos[randomIndex],
      mensaje: mensajes[randomIndex],
      fecha: 'Justo ahora',
      leida: false,
      timestamp: new Date().toISOString()
    };
    
    setAlertas(prev => [nuevaAlerta, ...prev]);
    
    // Forzar notificación inmediata
    setTimeout(() => {
      sendLocalNotification(
        nuevaAlerta.tipo,
        nuevaAlerta.mensaje,
        {
          alertaId: nuevaAlerta.id,
          tipo: 'simulada',
          timestamp: new Date().toISOString()
        }
      );
    }, 500);
    
    Alert.alert('🎯 Alerta Simulada', 'Se ha creado y notificado una alerta de prueba');
  };

  const renderRightActions = (progress, dragX, alertaId) => {
    const trans = dragX.interpolate({
      inputRange: [-100, 0],
      outputRange: [1, 0],
      extrapolate: 'clamp',
    });

    return (
      <View style={styles.rightActionsContainer}>
        <TouchableOpacity
          style={styles.deleteActionButton}
          onPress={() => confirmarEliminacion(alertaId)}
        >
          <Ionicons name="trash-outline" size={24} color="white" />
          <Text style={styles.actionText}>Eliminar</Text>
        </TouchableOpacity>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>🔔 Alertas</Text>
          <Text style={styles.subtitle}>Cargando...</Text>
        </View>
        <View style={styles.loadingContainer}>
          <Ionicons name="refresh-outline" size={40} color="#2d5a2d" />
          <Text style={styles.loadingText}>Cargando alertas...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Text style={styles.title}>🔔 Alertas</Text>
          <View style={styles.headerInfo}>
            <Text style={styles.subtitle}>
              {alertas.length} alerta{alertas.length !== 1 ? 's' : ''}
              {alertas.filter(a => !a.leida).length > 0 && 
                ` · ${alertas.filter(a => !a.leida).length} sin leer`}
            </Text>
            
            <View style={styles.headerButtons}>
              <TouchableOpacity 
                style={[styles.headerButton, styles.toggleButton]}
                onPress={toggleNotificationEnabled}
              >
                <Ionicons 
                  name={notificationEnabled ? "notifications" : "notifications-off"} 
                  size={18} 
                  color={notificationEnabled ? "#2d5a2d" : "#ff6b6b"} 
                />
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={[styles.headerButton, styles.testButton]}
                onPress={pruebaNotificacion}
              >
                <Ionicons name="notifications-outline" size={18} color="#2d5a2d" />
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={[styles.headerButton, styles.simulateButton]}
                onPress={simularNuevaAlerta}
              >
                <Ionicons name="add-circle-outline" size={18} color="#2d5a2d" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>

      <ScrollView 
        style={styles.scrollView}
        refreshControl={
          <RefreshControl 
            refreshing={refreshing} 
            onRefresh={onRefresh}
            colors={['#2d5a2d']}
            tintColor="#2d5a2d"
          />
        }
      >
        {alertas.map((alerta) => (
          <Swipeable
            key={alerta.id}
            ref={ref => swipeableRefs.current[alerta.id] = ref}
            friction={2}
            rightThreshold={40}
            renderRightActions={(progress, dragX) => 
              renderRightActions(progress, dragX, alerta.id)
            }
          >
            <TouchableOpacity 
              style={[
                styles.alertaCard,
                !alerta.leida && styles.alertaNoLeida
              ]}
              onPress={() => marcarComoLeida(alerta.id)}
              activeOpacity={0.7}
              onLongPress={() => {
                Alert.alert(
                  'Opciones de alerta',
                  '¿Qué acción deseas realizar?',
                  [
                    { text: 'Cancelar', style: 'cancel' },
                    { 
                      text: 'Marcar como leída', 
                      onPress: () => marcarComoLeida(alerta.id)
                    },
                    { 
                      text: 'Eliminar', 
                      onPress: () => confirmarEliminacion(alerta.id),
                      style: 'destructive'
                    }
                  ]
                );
              }}
            >
              <View style={styles.alertaHeader}>
                <View style={styles.alertaTipoContainer}>
                  <Text style={styles.alertaTipo}>{alerta.tipo}</Text>
                  {!alerta.leida && (
                    <View style={styles.unreadBadge}>
                      <Text style={styles.unreadBadgeText}>NUEVO</Text>
                    </View>
                  )}
                </View>
                <TouchableOpacity 
                  onPress={(e) => {
                    e.stopPropagation();
                    confirmarEliminacion(alerta.id);
                  }}
                >
                  <Ionicons name="close" size={20} color="#999" />
                </TouchableOpacity>
              </View>
              
              <Text style={styles.alertaMensaje}>{alerta.mensaje}</Text>
              
              <View style={styles.alertaFooter}>
                <View style={styles.fechaContainer}>
                  <Ionicons name="time-outline" size={14} color="#666" />
                  <Text style={styles.alertaFecha}>{alerta.fecha}</Text>
                </View>
                
                <View style={styles.statusContainer}>
                  {alerta.leida ? (
                    <View style={styles.leidaContainer}>
                      <Ionicons name="checkmark-circle" size={14} color="#4CAF50" />
                      <Text style={styles.leidaText}>Leída</Text>
                    </View>
                  ) : (
                    <View style={styles.noLeidaContainer}>
                      <Ionicons name="alert-circle" size={14} color="#ff6b6b" />
                      <Text style={styles.noLeidaText}>Sin leer</Text>
                    </View>
                  )}
                </View>
              </View>
              
              <View style={styles.swipeHint}>
                <Ionicons name="swap-horizontal" size={12} color="#999" />
                <Text style={styles.swipeHintText}>Desliza para eliminar • Mantén presionado para opciones</Text>
              </View>
            </TouchableOpacity>
          </Swipeable>
        ))}
        
        {alertas.length === 0 && (
          <View style={styles.emptyContainer}>
            <Ionicons name="notifications-off-outline" size={60} color="#ccc" />
            <Text style={styles.emptyText}>No hay alertas</Text>
            <Text style={styles.emptySubtext}>Todo está en orden en tu invernadero</Text>
            
            <TouchableOpacity 
              style={styles.simulateEmptyButton}
              onPress={simularNuevaAlerta}
            >
              <Ionicons name="add-circle" size={20} color="#2d5a2d" />
              <Text style={styles.simulateEmptyText}>Simular nueva alerta</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.footerRow}>
          <TouchableOpacity 
            style={[styles.footerButton, styles.markAllButton]}
            onPress={() => {
              Alert.alert(
                'Marcar todas como leídas',
                '¿Marcar todas las alertas como leídas?',
                [
                  { text: 'Cancelar', style: 'cancel' },
                  { 
                    text: 'Marcar todas', 
                    onPress: () => {
                      setAlertas(prev => 
                        prev.map(alerta => ({ ...alerta, leida: true }))
                      );
                      // Limpiar cache de notificaciones
                      lastNotifiedRef.current = {};
                    }
                  }
                ]
              );
            }}
          >
            <Ionicons name="checkmark-done" size={18} color="#2d5a2d" />
            <Text style={styles.footerButtonText}>Marcar todas</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.footerButton, styles.clearButton]}
            onPress={() => {
              Alert.alert(
                'Eliminar todas',
                '¿Eliminar todas las alertas?',
                [
                  { text: 'Cancelar', style: 'cancel' },
                  { 
                    text: 'Eliminar todas', 
                    onPress: () => {
                      setAlertas([]);
                      swipeableRefs.current = {};
                      lastNotifiedRef.current = {};
                    },
                    style: 'destructive'
                  }
                ]
              );
            }}
          >
            <Ionicons name="trash-outline" size={18} color="#ff6b6b" />
            <Text style={[styles.footerButtonText, styles.clearButtonText]}>Limpiar</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    paddingTop: 60,
    paddingBottom: 20,
    paddingHorizontal: 20,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  headerContent: {
    marginTop: 10,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#2d5a2d',
    marginBottom: 8,
  },
  headerInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
  },
  headerButtons: {
    flexDirection: 'row',
  },
  headerButton: {
    padding: 8,
    borderRadius: 20,
    marginLeft: 8,
  },
  toggleButton: {
    backgroundColor: '#f0f7f0',
  },
  testButton: {
    backgroundColor: '#e8f4f8',
  },
  simulateButton: {
    backgroundColor: '#f0f0f0',
  },
  scrollView: {
    flex: 1,
    padding: 16,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
  },
  emptyContainer: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#999',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#aaa',
    marginTop: 8,
    textAlign: 'center',
    marginBottom: 20,
  },
  simulateEmptyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 20,
    backgroundColor: '#f0f7f0',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#d4e6d4',
  },
  simulateEmptyText: {
    color: '#2d5a2d',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
  },
  alertaCard: {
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
  alertaNoLeida: {
    borderLeftWidth: 4,
    borderLeftColor: '#ff6b6b',
    backgroundColor: '#fff9f9',
  },
  alertaHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  alertaTipoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    flex: 1,
  },
  alertaTipo: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2d5a2d',
    marginRight: 8,
  },
  unreadBadge: {
    backgroundColor: '#ff6b6b',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  unreadBadgeText: {
    color: 'white',
    fontSize: 10,
    fontWeight: 'bold',
  },
  alertaMensaje: {
    fontSize: 14,
    color: '#333',
    marginBottom: 12,
    lineHeight: 20,
  },
  alertaFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  fechaContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  alertaFecha: {
    fontSize: 12,
    color: '#666',
    marginLeft: 4,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  leidaContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  leidaText: {
    fontSize: 12,
    color: '#4CAF50',
    fontWeight: '600',
    marginLeft: 4,
  },
  noLeidaContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  noLeidaText: {
    fontSize: 12,
    color: '#ff6b6b',
    fontWeight: '600',
    marginLeft: 4,
  },
  swipeHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  swipeHintText: {
    fontSize: 10,
    color: '#999',
    marginLeft: 4,
    textAlign: 'center',
  },
  rightActionsContainer: {
    width: 80,
    flexDirection: 'row',
    marginBottom: 12,
  },
  deleteActionButton: {
    flex: 1,
    backgroundColor: '#ff6b6b',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
  },
  actionText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
  },
  footer: {
    padding: 16,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e9ecef',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  footerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    marginHorizontal: 4,
  },
  markAllButton: {
    backgroundColor: '#f0f7f0',
    borderColor: '#d4e6d4',
  },
  clearButton: {
    backgroundColor: '#fff5f5',
    borderColor: '#ffd4d4',
  },
  footerButtonText: {
    color: '#2d5a2d',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
  },
  clearButtonText: {
    color: '#ff6b6b',
  },
});