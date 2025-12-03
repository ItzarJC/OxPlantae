// ======================
// 🔥 DEPENDENCIAS
// ======================
const express = require("express");
const cors = require("cors");
const admin = require("firebase-admin");
const fetch = require("node-fetch"); // para peticiones a Google OAuth
const serviceAccount = require("./firebase-key.json");

// ======================
// 🔥 CONFIGURACIÓN FIREBASE
// ======================
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  // Línea para Realtime Database
  databaseURL: "https://oxplantae-87e5c-default-rtdb.firebaseio.com/"
});

const db = admin.firestore();
// AGREGA esta línea para Realtime Database
const rtdb = admin.database();

// ======================
// ⚙️ CONFIGURACIÓN EXPRESS
// ======================
const app = express();
app.use(cors());
app.use(express.json());

// ======================
// 👤 MICROSERVICIOS USUARIOS
// ======================

// Crear nuevo usuario
app.post("/create", async (req, res) => {
  const { nombreCompleto, google_id, correo } = req.body;

  try {
    await db.collection("Usuario").add({
      nombre_completo: nombreCompleto,
      google_id,
      correo,
      fecha_registro: new Date(),
    });
    res.send("Registro exitoso");
  } catch (error) {
    console.error(error);
    res.status(500).send("Error al registrar usuario");
  }
});

// Consultar todos los usuarios
app.get("/usuarios", async (req, res) => {
  try {
    const snapshot = await db.collection("Usuario").get();
    const usuarios = snapshot.docs.map(doc => ({ id_usuario: doc.id, ...doc.data() }));
    res.send(usuarios);
  } catch (error) {
    console.error(error);
    res.status(500).send("Error al obtener usuarios");
  }
});

// Verificar si un usuario ya está registrado (por correo)
app.get("/verificarUsuario", async (req, res) => {
  const correo = req.query.correo || "";

  try {
    const snapshot = await db.collection("Usuario").where("correo", "==", correo).get();
    if (snapshot.empty) {
      return res.send([]);
    }
    const usuarios = snapshot.docs.map(doc => ({ id_usuario: doc.id, ...doc.data() }));
    res.send(usuarios);
  } catch (error) {
    console.error(error);
    res.status(500).send("Error de servidor");
  }
});

// Actualizar usuario
app.put("/updateUsuario", async (req, res) => {
  const { id_usuario, nombre_completo, correo } = req.body;

  try {
    await db.collection("Usuario").doc(id_usuario).update({
      nombre_completo,
      correo,
      fecha_actualizacion: new Date()
    });
    res.send("Usuario actualizado exitosamente");
  } catch (error) {
    console.error(error);
    res.status(500).send("Error al actualizar usuario");
  }
});

// 🔑 Login con Google
app.post("/auth/google", async (req, res) => {
  const { token } = req.body;
  console.log('🟡 INICIANDO auth/google para token:', token?.substring(0, 20) + '...');

  try {
    const userInfoResponse = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${token}` },
    });

    const userInfo = await userInfoResponse.json();
    const nombreCompleto = userInfo.name || "Usuario Google";
    const correo = userInfo.email;
    const googleId = userInfo.id;

    console.log("👤 UserInfo:", userInfo);

    // Buscar usuario por correo
    const snapshot = await db.collection("Usuario").where("correo", "==", correo).get();

    if (!snapshot.empty) {
      const doc = snapshot.docs[0];
      await doc.ref.update({ fecha_last_login: new Date() });
      return res.json({ message: "Login exitoso", user: { id_usuario: doc.id, ...doc.data() } });
    }

    // Si no existe, crear usuario nuevo
    const newUserRef = await db.collection("Usuario").add({
      nombre_completo: nombreCompleto,
      correo,
      google_id: googleId,
      fecha_registro: new Date(),
      fecha_last_login: new Date()
    });

    const newUser = await newUserRef.get();
    res.json({
      message: "Usuario creado exitosamente",
      user: { id_usuario: newUser.id, ...newUser.data() }
    });

  } catch (error) {
    console.error("💥 Error general en auth/google:", error);
    res.status(500).json({ error: "Error en la autenticación", details: error.message });
  }
});

// Obtener usuario por email
app.get("/usuario/:email", async (req, res) => {
  const email = req.params.email;

  try {
    const snapshot = await db.collection("Usuario").where("correo", "==", email).get();
    if (snapshot.empty) {
      return res.status(404).send("Usuario no encontrado");
    }
    const usuario = { id_usuario: snapshot.docs[0].id, ...snapshot.docs[0].data() };
    res.send(usuario);
  } catch (error) {
    console.error(error);
    res.status(500).send("Error al obtener usuario");
  }
});

// Actualizar usuario por ID
app.put("/usuario/:id", async (req, res) => {
  const id = req.params.id;
  const { nombre_completo, correo } = req.body;

  try {
    await db.collection("Usuario").doc(id).update({
      nombre_completo,
      correo,
      fecha_actualizacion: new Date()
    });
    res.send("Usuario actualizado exitosamente");
  } catch (error) {
    console.error(error);
    res.status(500).send("Error al actualizar usuario");
  }
});

// ======================
// 🌱 MICROSERVICIOS PLANTAS
// ======================

// Obtener todas las plantas
app.get("/plantas", async (req, res) => {
  try {
    const snapshot = await db.collection("planta").orderBy("fecha_creacion", "desc").get();
    const plantas = snapshot.docs.map(doc => ({ id_planta: doc.id, ...doc.data() }));
    res.send(plantas);
  } catch (error) {
    console.error(error);
    res.status(500).send("Error al obtener plantas");
  }
});

// Crear nueva planta
app.post("/insertPlanta", async (req, res) => {
  const { nombre_planta, imagen, ph, humedad, nivel_riesgo, tipo_plaga } = req.body;

  try {
    await db.collection("planta").add({
      nombre_planta,
      imagen,
      ph,
      humedad,
      nivel_riesgo,
      tipo_plaga,
      fecha_creacion: new Date()
    });
    res.send("Planta registrada exitosamente");
  } catch (error) {
    console.error(error);
    res.status(500).send("Error al crear planta");
  }
});

// Obtener una planta específica
app.get("/plantas/:id", async (req, res) => {
  const id = req.params.id;

  try {
    const doc = await db.collection("planta").doc(id).get();
    if (!doc.exists) {
      return res.status(404).send("Planta no encontrada");
    }
    res.send({ id_planta: doc.id, ...doc.data() });
  } catch (error) {
    console.error(error);
    res.status(500).send("Error al obtener la planta");
  }
});

// Actualizar planta
app.put("/plantas/:id", async (req, res) => {
  const id = req.params.id;
  const { nombre_planta, imagen, ph, humedad, nivel_riesgo, tipo_plaga } = req.body;

  try {
    await db.collection("planta").doc(id).update({
      nombre_planta,
      imagen,
      ph,
      humedad,
      nivel_riesgo,
      tipo_plaga,
      fecha_actualizacion: new Date()
    });
    res.send("Planta actualizada exitosamente");
  } catch (error) {
    console.error(error);
    res.status(500).send("Error al actualizar planta");
  }
});

// Eliminar planta
app.delete("/plantas/:id", async (req, res) => {
  const id = req.params.id;

  try {
    await db.collection("planta").doc(id).delete();
    res.send("Planta eliminada exitosamente");
  } catch (error) {
    console.error(error);
    res.status(500).send("Error al eliminar planta");
  }
});

// ======================
// 🔔 MICROSERVICIOS DE ALERTAS Y SENSORES
// ======================

// Obtener todas las alertas (movimiento + sensores)
app.get("/alertas", async (req, res) => {
  try {
    // Obtener alertas de movimiento de RTDB
    const movimientoSnapshot = await rtdb.ref("alertas").orderByKey().limitToLast(20).once('value');
    const movimientoAlertas = movimientoSnapshot.val() || {};
    
    // Obtener alertas de sensores de Firestore
    const sensoresSnapshot = await db.collection("alertas_sensores").orderBy("timestamp", "desc").limit(20).get();
    const sensoresAlertas = sensoresSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      tipo: "sensor",
      fecha: doc.data().timestamp ? new Date(doc.data().timestamp).toLocaleString() : null
    }));
    
    // Combinar y formatear alertas de movimiento
    const movimientoArray = Object.keys(movimientoAlertas)
      .filter(key => key.startsWith('movimiento_'))
      .map(key => ({
        id: key,
        ...movimientoAlertas[key],
        tipo: "movimiento",
        fecha: formatTimestamp(movimientoAlertas[key].timestamp),
        message: "🚨 Movimiento detectado en el invernadero"
      }))
      .reverse();
    
    // Combinar todas las alertas
    const todasLasAlertas = [...movimientoArray, ...sensoresAlertas]
      .sort((a, b) => {
        const timeA = a.timestamp || a.fecha;
        const timeB = b.timestamp || b.fecha;
        return new Date(timeB) - new Date(timeA);
      })
      .slice(0, 20);
    
    res.json(todasLasAlertas);
  } catch (error) {
    console.error("Error obteniendo todas las alertas:", error);
    res.status(500).json({ error: "Error al obtener alertas" });
  }
});

// Marcar alerta como leída
app.put("/alertas/:id/read", async (req, res) => {
  const alertId = req.params.id;

  try {
    if (alertId.startsWith('movimiento_')) {
      await rtdb.ref(`alertas/${alertId}`).update({
        read: true,
        readAt: new Date().toISOString()
      });
    } else {
      await db.collection("alertas_sensores").doc(alertId).update({
        read: true,
        readAt: new Date()
      });
    }
    
    res.json({ message: "Alerta marcada como leída" });
  } catch (error) {
    console.error("Error actualizando alerta:", error);
    res.status(500).json({ error: "Error al marcar alerta como leída" });
  }
});

// Función para formatear timestamp de movimiento
function formatTimestamp(timestamp) {
  if (!timestamp) return "Fecha desconocida";
  
  try {
    if (timestamp.startsWith('T') && timestamp.includes('_')) {
      const [timePart, datePart] = timestamp.slice(1).split('_');
      
      if (timePart.length === 6 && datePart.length === 6) {
        const hours = timePart.substring(0, 2);
        const minutes = timePart.substring(2, 4);
        const seconds = timePart.substring(4, 6);
        
        const day = datePart.substring(0, 2);
        const month = datePart.substring(2, 4);
        const year = "20" + datePart.substring(4, 6);
        
        return `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`;
      }
    }
    
    return timestamp;
  } catch (error) {
    console.error("Error formateando timestamp:", error);
    return timestamp;
  }
}
// ======================
// 🚀 INICIO DEL SERVIDOR
// ======================
const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  console.log("🔥 Servidor corriendo en el puerto " + PORT);
});