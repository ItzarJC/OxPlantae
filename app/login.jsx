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
import API_BASE from '../config';

export default function LoginScreen() {
  const navigation = useNavigation();

  WebBrowser.maybeCompleteAuthSession();

  // ✅ USAR EL USERNAME CORRECTO: ale_itzar
  const redirectUri = "https://auth.expo.io/@ale_itzar/oxplantae";

  console.log("🎯 REDIRECT URI CORREGIDO:", redirectUri);

  const [request, response, promptAsync] = Google.useAuthRequest({
    clientId: '109530859386-o5ct8tea1sc8kjhedbmjgmm391afpoec.apps.googleusercontent.com',

    redirectUri: redirectUri,
  });

 React.useEffect(() => {
    if (request) {
      console.log("=== 🎯 DEBUG COMPLETO DE GOOGLE OAUTH ===");
      console.log("1. Client ID usado:", request.clientId);
      console.log("2. Redirect URI:", request.redirectUri);
      console.log("3. Scopes:", request.scopes);
      console.log("4. URL COMPLETA de Google:");
      console.log(request.url);
      console.log("=== FIN DEBUG ===");
    }
  }, [request]);

  React.useEffect(() => {
    console.log("🔍 RESPONSE:", response);
  }, [response]);


  // ✅ USEFFECT para manejar respuesta
  React.useEffect(() => {
    console.log("🔄 Estado de response:", response);

    if (response?.type === "success") {
      const { authentication } = response;
      console.log("✅ Token Google obtenido:", authentication?.accessToken);
      
      if (authentication?.accessToken) {
        enviarTokenAlBackend(authentication.accessToken);
      }
    } else if (response?.type === "error") {
      console.log("❌ Error en login Google:", response.error);
      Alert.alert("Error", `No se pudo iniciar sesión: ${response.error}`);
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
  console.log("🟡 Iniciando Google Login...");
  console.log("⏰ Hora actual:", new Date().toISOString());
  
  try {
    const result = await promptAsync();
    console.log("📱 Resultado COMPLETO:", JSON.stringify(result, null, 2));
    
    // No canceles - déjalo completar para ver el error real
  } catch (error) {
    console.error("🔴 Error en promptAsync:", error);
  }
};

// ✅ Función para ir al dashboard directamente (modo prueba)
  const handleTestAccess = () => {
    console.log("🧪 Acceso de prueba al dashboard");
    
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