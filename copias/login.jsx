import { useAuth } from "../context/AuthContext";
import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  Alert,
  Platform
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import * as Google from "expo-auth-session/providers/google";
import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";

WebBrowser.maybeCompleteAuthSession();

export default function LoginScreen() {
  const navigation = useNavigation();
  const { login } = useAuth();
  const API_BASE = "http://192.168.1.68:3001";

  const [request, response, promptAsync] = Google.useAuthRequest({
    webClientId: '391043656169-5gtjpn4f6i97otk0tjt3shh74dvu7d2t.apps.googleusercontent.com',
    iosClientId: '391043656169-7rulvb83lmpd2v8fabmemjasru6d28h3.apps.googleusercontent.com',
    androidClientId: '391043656169-93m6h34f695e5aslav1ll3lndh6rual7.apps.googleusercontent.com',
  });

  // ✅ USEFFECT QUE FALTABA - Maneja la respuesta de Google
  React.useEffect(() => {
    console.log("🔄 Estado de response:", response);

    if (response?.type === "success") {
      const { authentication } = response;
      console.log("✅ Token Google obtenido:", authentication.accessToken);
      enviarTokenAlBackend(authentication.accessToken);
    } else if (response?.type === "error") {
      console.log("❌ Error en login Google:", response.error);
      Alert.alert("Error", "No se pudo iniciar sesión con Google");
    } else if (response?.type === "dismiss") {
      console.log("❌ Modal descartado");
    }
  }, [response]);

  const enviarTokenAlBackend = async (token) => {
    try {
      console.log("🔐 Enviando token al backend...");
      const response = await fetch(`${API_BASE}/auth/google`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ token: token }),
      });

      const userData = await response.json();

      if (response.ok) {
        console.log("✅ Login exitoso con backend");
        login(userData.user);
        navigation.replace("(tabs)");
      } else {
        Alert.alert("Error", userData.error || "Error en el servidor");
      }
    } catch (error) {
      console.error("💥 Error con backend:", error);
      Alert.alert("Error", "No se pudo conectar con el servidor");
    }
  };

  const handleGoogleLogin = async () => {
    console.log("🟡 Botón presionado - Request disponible:", !!request);
    
    try {
      const result = await promptAsync();
      console.log("📱 RESULTADO:", result);
    } catch (error) {
      console.error("🔴 ERROR:", error);
      Alert.alert("Error", "No se pudo abrir Google Login");
    }
  };

  // ✅ Función para ir al dashboard directamente (modo prueba)
  const handleTestAccess = () => {
    console.log("🧪 Acceso de prueba al dashboard");
    
    // Crear usuario de prueba para el contexto
    login({
      id_usuario: 999,
      nombre_completo: "Usuario Prueba",
      correo: "prueba@oxplantae.com",
      google_id: "test_123",
      fecha_creacion: new Date().toISOString()
    });
    
    // Navegar al dashboard
    navigation.replace("(tabs)");
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>🌿 Oxplantae</Text>
      <View>
        <Image
          source={require("/Users/alejandro.jc/oxplantae/assets/images/oxplantae.png")}
          style={styles.imagen}
        />
      </View>
      <Text style={styles.subtitle}>Sistema de Videovigilancia</Text>

      {/* Botón de Google */}
      <TouchableOpacity
        style={styles.button}
        onPress={handleGoogleLogin}
        disabled={!request}
      >
        <View style={styles.buttonContent}>
          <Image
            source={require("/Users/alejandro.jc/oxplantae/assets/images/google.png")}
            style={styles.googleIcon}
          />
          <Text style={styles.buttonText}>Ingresar con Google</Text>
        </View>
      </TouchableOpacity>

      {/* ✅ Botón para acceso de prueba */}
      <TouchableOpacity
        style={[styles.button, styles.testButton]}
        onPress={handleTestAccess}
      >
        <View style={styles.buttonContent}>
          <Text style={[styles.buttonText, styles.testButtonText]}>
            🧪 Acceso de Prueba al Dashboard
          </Text>
        </View>
      </TouchableOpacity>

      {/* Texto informativo */}
      <Text style={styles.testNote}>
        Usa este botón para probar las funcionalidades sin login
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f0f9f0",
    padding: 20,
  },
  title: {
    fontSize: 36,
    fontWeight: "bold",
    color: "#2d5a2d",
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 18,
    color: "#4a7c4a",
    marginBottom: 50,
  },
  button: {
    backgroundColor: "#ffffffff",
    paddingVertical: 15,
    paddingHorizontal: 30,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#ddd",
    marginBottom: 15,
    width: '100%',
  },
  testButton: {
    backgroundColor: "#2d5a2d",
    borderColor: "#2d5a2d",
  },
  buttonText: {
    color: "black",
    fontSize: 18,
    fontWeight: "bold",
    textAlign: "center",
  },
  testButtonText: {
    color: "white",
  },
  imagen: {
    width: 250,
    height: 250,
    resizeMode: "contain",
    marginBottom: 20,
  },
  buttonContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  googleIcon: {
    width: 25,
    height: 25,
    marginRight: 12,
  },
  testNote: {
    fontSize: 12,
    color: "#666",
    marginTop: 10,
    textAlign: "center",
    fontStyle: "italic",
  },
});