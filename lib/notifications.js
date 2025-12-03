import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import Constants from 'expo-constants';

// Configurar el comportamiento de las notificaciones
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

// Solicitar permisos para notificaciones
export async function registerForPushNotificationsAsync() {
  let token;

  if (Platform.OS === 'web') {
    console.log('Las notificaciones push no están disponibles en web');
    return null;
  }

  if (Device.isDevice) {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    
    if (finalStatus !== 'granted') {
      console.log('Permiso para notificaciones no concedido');
      return null;
    }
    
    try {
      // Para Expo Go, obtenemos el token de forma simple
      token = (await Notifications.getExpoPushTokenAsync()).data;
      console.log('✅ Token de notificación obtenido:', token);
    } catch (error) {
      console.error('❌ Error al obtener token:', error);
    }
  } else {
    console.log('⚠️ Las notificaciones push solo funcionan en dispositivos físicos');
  }

  // Configurar canal de notificación para Android
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#2d5a2d',
      sound: 'default',
    });
    
    await Notifications.setNotificationChannelAsync('alertas', {
      name: 'Alertas del Sistema',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 500, 250, 500],
      lightColor: '#FF6B6B',
      sound: 'default',
    });
  }

  return token;
}

// Enviar una notificación push local
export async function sendLocalNotification(title, body, data = {}) {
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: title || '🌿 OxPlantae',
        body: body || 'Nueva alerta en tu invernadero',
        data: { ...data },
        sound: 'default',
        priority: Notifications.AndroidNotificationPriority.HIGH,
        badge: 1,
        autoDismiss: false,
      },
      trigger: null, // Enviar inmediatamente
    });
    console.log('✅ Notificación local enviada:', title);
  } catch (error) {
    console.error('❌ Error enviando notificación local:', error);
  }
}

// Configurar listeners para notificaciones
export function setupNotificationListeners(navigation) {
  // Listener cuando llega una notificación en primer plano
  const foregroundSubscription = Notifications.addNotificationReceivedListener(notification => {
    console.log('📲 Notificación recibida en primer plano:', notification.request.content.title);
  });

  // Listener cuando el usuario toca una notificación
  const responseSubscription = Notifications.addNotificationResponseReceivedListener(response => {
    console.log('👆 Usuario tocó notificación:', response.notification.request.content.title);
    
    // Navegar a la pantalla de notificaciones
    if (navigation) {
      navigation.navigate('(tabs)/notificaciones');
    }
  });

  return () => {
    foregroundSubscription?.remove();
    responseSubscription?.remove();
  };
}

// Obtener el número de notificaciones no leídas
export async function getBadgeCountAsync() {
  try {
    return await Notifications.getBadgeCountAsync();
  } catch (error) {
    console.error('Error obteniendo badge count:', error);
    return 0;
  }
}

// Resetear contador de notificaciones
export async function resetBadgeCount() {
  try {
    await Notifications.setBadgeCountAsync(0);
  } catch (error) {
    console.error('Error reseteando badge count:', error);
  }
}

// Verificar si hay permisos
export async function checkNotificationPermissions() {
  const settings = await Notifications.getPermissionsAsync();
  return settings.granted || settings.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
}

// Enviar notificación de prueba
export async function sendTestNotification() {
  await sendLocalNotification(
    '🔔 Prueba de Notificación',
    '¡Las notificaciones están funcionando correctamente!',
    { tipo: 'prueba', timestamp: new Date().toISOString() }
  );
}

// Verificar y notificar alertas sin leer
export async function checkAndNotifyUnreadAlerts(alertas, lastNotifiedRef) {
  try {
    // Encontrar alertas no leídas que no hayan sido notificadas
    const alertasSinLeer = alertas.filter(alerta => !alerta.leida);
    
    for (const alerta of alertasSinLeer) {
      const alertaKey = `notified_${alerta.id}`;
      
      // Si ya notificamos esta alerta, saltar
      if (lastNotifiedRef.current[alertaKey]) {
        continue;
      }
      
      // Marcar como notificada
      lastNotifiedRef.current[alertaKey] = true;
      
      // Enviar notificación
      await sendLocalNotification(
        alerta.tipo,
        alerta.mensaje,
        {
          alertaId: alerta.id,
          tipo: alerta.tipo,
          timestamp: new Date().toISOString(),
          auto: true
        }
      );
      
      console.log(`🔔 Notificación automática enviada para alerta: ${alerta.id}`);
    }
    
    // Limpiar notificaciones antiguas del cache (mantener solo las últimas 50)
    const keys = Object.keys(lastNotifiedRef.current);
    if (keys.length > 50) {
      keys.slice(0, keys.length - 50).forEach(key => {
        delete lastNotifiedRef.current[key];
      });
    }
    
  } catch (error) {
    console.error('Error en checkAndNotifyUnreadAlerts:', error);
  }
}