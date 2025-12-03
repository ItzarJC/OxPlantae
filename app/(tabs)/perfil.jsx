import { useAuth } from "../../context/AuthContext";

import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Modal,
  TextInput,
  TouchableWithoutFeedback,
  Keyboard,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";
import { API_BASE } from '../../config';


export default function PerfilScreen() {
  const router = useRouter();
  const [plantasCount, setPlantasCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const { user } = useAuth();
    console.log('👤 Usuario desde Context:', user); // ← Esto debería mostrar los datos

  const [editFormData, setEditFormData] = useState({
    nombre_completo: "",
    correo: "",
  });

  console.log('Usuario desde Context:', user);

  // Tu código se simplifica MÁXIMO
  const [usuario, setUsuario] = useState({
    id_usuario: user?.id_usuario,
    nombre_completo: user?.nombre_completo,
    correo: user?.correo,
    fecha_creacion: user?.fecha_creacion,
    plantasRegistradas: 0,
    alertasActivas: 0,
  });

const fetchPlantasCount = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE}/plantas`);
      const data = await response.json();
      setPlantasCount(data.length);
      setUsuario((prev) => ({
        ...prev,
        plantasRegistradas: data.length,
      }));
    } catch (error) {
      console.error("Error fetching plantas count:", error);
    } finally {
      setLoading(false);
    }
  };

  // Este efecto se ejecuta cada vez que la pantalla recibe foco
  useFocusEffect(
    React.useCallback(() => {
      fetchPlantasCount();
    }, [])
  );
  
  const handleCerrarSesion = () => {
    Alert.alert(
      "Cerrar Sesión",
      "¿Estás seguro de que quieres cerrar sesión?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Cerrar Sesión",
          style: "destructive",
          onPress: () => router.replace("/login"),
        },
      ]
    );
  };

  const handleEditarPerfil = () => {
    // Pre-cargar el formulario con los datos actuales
    setEditFormData({
      nombre_completo: usuario.nombre,
      correo: usuario.email,
    });
    setModalVisible(true);
  };

  const guardarPerfil = async () => {
    // Validaciones
    if (!editFormData.nombre_completo.trim()) {
      Alert.alert("Error", "El nombre es requerido");
      return;
    }

    if (!editFormData.correo.trim()) {
      Alert.alert("Error", "El correo es requerido");
      return;
    }

    setSaving(true);
    try {
      // Aquí iría el endpoint para actualizar el usuario
      // Por ahora solo actualizamos el estado local

      // Simulamos una llamada a la API
      await new Promise((resolve) => setTimeout(resolve, 1000));

      // Actualizar los datos locales
      setUsuario((prev) => ({
        ...prev,
        nombre: editFormData.nombre_completo,
        email: editFormData.correo,
      }));

      Alert.alert("Éxito", "Perfil actualizado correctamente");
      setModalVisible(false);
    } catch (error) {
      console.error("Error actualizando perfil:", error);
      Alert.alert("Error", "No se pudo actualizar el perfil");
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView style={styles.container}>
      {/* Header del Perfil */}
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Ionicons name="person" size={40} color="#fff" />
        </View>
        <Text style={styles.nombre}>{usuario.nombre}</Text>
        <Text style={styles.email}>{usuario.email}</Text>
      </View>

      {/* Estadísticas */}
      <View style={styles.statsContainer}>
        <View style={styles.statCard}>
          <Ionicons name="leaf" size={24} color="#4CAF50" />
          <Text style={styles.statNumber}>{usuario.plantasRegistradas}</Text>
          <Text style={styles.statLabel}>Plantas</Text>
        </View>

        <View style={styles.statCard}>
          <Ionicons name="notifications" size={24} color="#FF9800" />
          <Text style={styles.statNumber}>{usuario.alertasActivas}</Text>
          <Text style={styles.statLabel}>Alertas</Text>
        </View>

        <View style={styles.statCard}>
          <Ionicons name="calendar" size={24} color="#2196F3" />
          <Text style={styles.statNumber}>{usuario.miembroDesde}</Text>
          <Text style={styles.statLabel}>Miembro desde</Text>
        </View>
      </View>

      {/* Opciones */}
      <View style={styles.seccion}>
        <Text style={styles.seccionTitulo}>Configuración</Text>

        <TouchableOpacity style={styles.opcion} onPress={handleEditarPerfil}>
          <Ionicons name="person-outline" size={20} color="#666" />
          <Text style={styles.opcionTexto}>Editar Perfil</Text>
          <Ionicons name="chevron-forward" size={16} color="#ccc" />
        </TouchableOpacity>

        <TouchableOpacity style={styles.opcion}>
          <Ionicons name="notifications-outline" size={20} color="#666" />
          <Text style={styles.opcionTexto}>Notificaciones</Text>
          <Ionicons name="chevron-forward" size={16} color="#ccc" />
        </TouchableOpacity>

        <TouchableOpacity style={styles.opcion}>
          <Ionicons name="shield-checkmark-outline" size={20} color="#666" />
          <Text style={styles.opcionTexto}>Privacidad y Seguridad</Text>
          <Ionicons name="chevron-forward" size={16} color="#ccc" />
        </TouchableOpacity>
      </View>

      {/* Cerrar Sesión */}
      <TouchableOpacity
        style={styles.cerrarSesion}
        onPress={handleCerrarSesion}
      >
        <Ionicons name="log-out-outline" size={20} color="#d32f2f" />
        <Text style={styles.cerrarSesionTexto}>Cerrar Sesión</Text>
      </TouchableOpacity>

      <View style={styles.version}>
        <Text style={styles.versionTexto}>Oxplantae v1.0.0</Text>
      </View>

      {/* Modal para Editar Perfil */}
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
                <Text style={styles.modalTitle}>Editar Perfil</Text>
                <TouchableOpacity
                  onPress={() => setModalVisible(false)}
                  style={styles.closeButton}
                >
                  <Ionicons name="close" size={24} color="#666" />
                </TouchableOpacity>
              </View>

              <View style={styles.formContainer}>
                {/* Nombre Completo */}
                <Text style={styles.label}>Nombre Completo *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ingresa tu nombre completo"
                  value={editFormData.nombre_completo}
                  onChangeText={(text) =>
                    setEditFormData({ ...editFormData, nombre_completo: text })
                  }
                />

                {/* Correo Electrónico */}
                <Text style={styles.label}>Correo Electrónico *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ingresa tu correo electrónico"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={editFormData.correo}
                  onChangeText={(text) =>
                    setEditFormData({ ...editFormData, correo: text })
                  }
                />

                {/* Información adicional */}
                <View style={styles.infoBox}>
                  <Ionicons
                    name="information-circle-outline"
                    size={20}
                    color="#666"
                  />
                  <Text style={styles.infoText}>
                    Los demás datos del perfil se mantendrán sin cambios.
                  </Text>
                </View>
              </View>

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
                  style={[
                    styles.button,
                    styles.saveButton,
                    saving && styles.disabledButton,
                  ]}
                  onPress={guardarPerfil}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color="white" />
                  ) : (
                    <Text style={styles.saveButtonText}>Guardar Cambios</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8f9fa",
  },
  header: {
    backgroundColor: "#2d5a2d",
    padding: 30,
    alignItems: "center",
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#4a7c4a",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  nombre: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
    marginBottom: 4,
  },
  email: {
    fontSize: 16,
    color: "#e8f5e8",
  },
  statsContainer: {
    flexDirection: "row",
    padding: 20,
    backgroundColor: "#fff",
  },
  statCard: {
    flex: 1,
    alignItems: "center",
  },
  statNumber: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#2d5a2d",
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: "#666",
    marginTop: 4,
  },
  seccion: {
    backgroundColor: "#fff",
    marginTop: 20,
    paddingHorizontal: 20,
  },
  seccionTitulo: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#2d5a2d",
    marginBottom: 16,
    marginTop: 20,
  },
  opcion: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  opcionTexto: {
    flex: 1,
    fontSize: 16,
    color: "#333",
    marginLeft: 12,
  },
  cerrarSesion: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    marginTop: 20,
    padding: 20,
  },
  cerrarSesionTexto: {
    fontSize: 16,
    color: "#d32f2f",
    fontWeight: "600",
    marginLeft: 12,
  },
  version: {
    alignItems: "center",
    padding: 20,
  },
  versionTexto: {
    fontSize: 12,
    color: "#888",
  },
  loadingContainer: {
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: "#666",
  },
  // Estilos del Modal
  modalContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    padding: 20,
  },
  modalContent: {
    backgroundColor: "white",
    borderRadius: 16,
    width: "100%",
    maxHeight: "60%",
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#2d5a2d",
  },
  closeButton: {
    padding: 4,
  },
  formContainer: {
    padding: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
    marginBottom: 8,
    marginTop: 16,
  },
  input: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: "#f9f9f9",
  },
  infoBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f8f9fa",
    padding: 12,
    borderRadius: 8,
    marginTop: 20,
  },
  infoText: {
    fontSize: 14,
    color: "#666",
    marginLeft: 8,
    flex: 1,
  },
  modalButtons: {
    flexDirection: "row",
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: "#f0f0f0",
    gap: 12,
  },
  button: {
    flex: 1,
    padding: 16,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelButton: {
    backgroundColor: "#f5f5f5",
    borderWidth: 1,
    borderColor: "#ddd",
  },
  saveButton: {
    backgroundColor: "#4CAF50",
  },
  disabledButton: {
    backgroundColor: "#a5d6a7",
  },
  cancelButtonText: {
    color: "#666",
    fontSize: 16,
    fontWeight: "600",
  },
  saveButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
  },
});
