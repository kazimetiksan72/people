import { useMemo, useState } from "react";

import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import IconButton from "@mui/material/IconButton";
import OutlinedInput from "@mui/material/OutlinedInput";
import InputLabel from "@mui/material/InputLabel";
import InputAdornment from "@mui/material/InputAdornment";
import FormControl from "@mui/material/FormControl";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import Alert from "@mui/material/Alert";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogActions from "@mui/material/DialogActions";

import Visibility from "@mui/icons-material/Visibility";
import VisibilityOff from "@mui/icons-material/VisibilityOff";
import KeyRoundedIcon from "@mui/icons-material/KeyRounded";
import FaceRoundedIcon from "@mui/icons-material/FaceRounded";
import FingerprintRoundedIcon from "@mui/icons-material/FingerprintRounded";
import { browserSupportsWebAuthn } from "@simplewebauthn/browser";

import { useNavigate } from "react-router-dom";
import { signIn, startSession } from "./redux/requests";
import { registerPasskey, shouldOfferPasskey, signInWithPasskey } from "./api/passkeys";

const SignIn = () => {
  const [userInfo, setUserInfo] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [offer, setOffer] = useState(null);

  const navigate = useNavigate();
  const year = useMemo(() => new Date().getFullYear(), []);

  const handleEmailChange = (e) => {
    // Emaili her zaman küçük harfe çevir
    const v = (e.target.value || "").toLowerCase();
    setUserInfo((p) => ({ ...p, email: v }));
    setErrorMessage("");
  };

  const handlePasswordChange = (e) => {
    setUserInfo((p) => ({ ...p, password: e.target.value }));
    setErrorMessage("");
  };

  const handlePasskey = async () => {
    setErrorMessage("");
    setLoading(true);
    try {
      const response = await signInWithPasskey();
      startSession(response);
      navigate("/");
    } catch (error) {
      setErrorMessage(error.response?.data?.code === "UNKNOWN_PASSKEY"
        ? "Bu giriş anahtarı artık geçerli değil. Şifrenizle giriş yapıp yeni bir anahtar oluşturun."
        : "Şifresiz giriş tamamlanamadı. Bu cihazda şifresiz girişi açmak için e-posta ve şifrenizle giriş yapın.");
    } finally {
      setLoading(false);
    }
  };

  const finishSignIn = () => {
    setOffer(null);
    setUserInfo({ email: "", password: "" });
    navigate("/", { replace: true });
  };

  const createPasskey = async () => {
    setOffer({ ...offer, saving: true });
    try {
      await registerPasskey(offer.xauth, userInfo.password);
      finishSignIn();
    } catch (error) {
      setOffer({
        xauth: offer.xauth,
        error: error.name === "NotAllowedError"
          ? "Kurulum iptal edildi veya süre doldu."
          : "Şifresiz giriş açılamadı. Tekrar deneyebilir veya ana sayfaya geçebilirsiniz.",
      });
    }
  };

  const handleSubmit = () => {
    setErrorMessage("");
    setLoading(true);
    signIn({
      ...userInfo,
      callback: async (ok, xauth) => {
        if (!ok) {
          setLoading(false);
          setErrorMessage("E-posta veya şifre hatalı.");
          return;
        }
        if (browserSupportsWebAuthn()) {
          const showOffer = await shouldOfferPasskey(xauth).catch(() => false);
          if (showOffer) {
            setOffer({ xauth });
            return;
          }
        }
        finishSignIn();
      },
    });
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        bgcolor: "#fff",
        px: { xs: 2, sm: 3 },
        py: { xs: 3, sm: 4 },
      }}
    >
      <Box sx={{ width: "100%", maxWidth: 420 }}>
        {/* ÜST KONSEPT */}
        <Box sx={{ textAlign: "center", mb: 2 }}>
          <Box
            component="img"
            src="/ida-logo.png"
            alt="Ayvalık İDA Muhterem Locası logosu"
            sx={{
              width: { xs: 118, sm: 136 },
              height: { xs: 118, sm: 136 },
              mx: "auto",
              display: "block",
              objectFit: "contain",
            }}
          />

          <Box
            sx={{
              width: 120,
              height: 1,
              mx: "auto",
              mt: 1.5,
              background:
                "linear-gradient(90deg, transparent, #C8A24A, transparent)",
            }}
          />
        </Box>

        {/* FORM KARTI */}
        <Paper
          elevation={0}
          sx={{
            borderRadius: 2,
            border: "1px solid #E5E7EB",
            bgcolor: "#fff",
            p: { xs: 2, sm: 3 },
          }}
        >
          <Typography variant="h6" sx={{ fontWeight: 600, color: "#111827" }}>
            Giriş
          </Typography>

          <Box sx={{ display: "grid", gap: 1.75, mt: 2.5 }}>
            {errorMessage && (
              <Alert severity="error" sx={{ borderRadius: 1.25 }}>
                {errorMessage}
              </Alert>
            )}

            <TextField
              label="E-posta"
              disabled={loading}
              variant="outlined"
              fullWidth
              value={userInfo.email}
              onChange={handleEmailChange}
              autoComplete="email"
              // Mobil klavyede @ görünmesi için:
              type="email"
              inputProps={{
                inputMode: "email",
                autoCapitalize: "none", // iOS/Android otomatik büyük harfi kapatır
                autoCorrect: "off",
                spellCheck: "false",
              }}
            />

            <FormControl variant="outlined" fullWidth>
              <InputLabel>Şifre</InputLabel>
              <OutlinedInput
                disabled={loading}
                type={showPassword ? "text" : "password"}
                value={userInfo.password}
                onChange={handlePasswordChange}
                autoComplete="current-password"
                endAdornment={
                  <InputAdornment position="end">
                    <IconButton
                      onClick={() => setShowPassword((s) => !s)}
                      edge="end"
                      aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}
                    >
                      {showPassword ? <VisibilityOff /> : <Visibility />}
                    </IconButton>
                  </InputAdornment>
                }
                label="Şifre"
              />
            </FormControl>

            <Button
              size="large"
              variant="contained"
              disabled={loading}
              onClick={handleSubmit}
              sx={{
                mt: 0.75,
                borderRadius: 1.25,
                py: 1.5,
                fontWeight: 700,
                bgcolor: "#111827",
                "&:hover": { bgcolor: "#0b1220" },
              }}
            >
              {loading ? "GİRİŞ YAPILIYOR..." : "GİRİŞ YAP"}
            </Button>

            {browserSupportsWebAuthn() && (
              <Button
                size="large"
                variant="outlined"
                startIcon={<KeyRoundedIcon />}
                disabled={loading}
                onClick={handlePasskey}
                sx={{ borderRadius: 1.25, py: 1.25, color: "#111827", borderColor: "#9CA3AF", textTransform: "none" }}
              >
                Şifresiz giriş
              </Button>
            )}

            <Box sx={{ mt: 0.75, textAlign: "center", fontSize: 12, color: "#9CA3AF" }}>
              © {year} Ayvalık İDA Muhterem Locası
            </Box>
          </Box>
        </Paper>
      </Box>
      <Dialog
        open={Boolean(offer)}
        onClose={offer?.saving ? undefined : finishSignIn}
        aria-labelledby="passkey-title"
        aria-describedby="passkey-description"
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle id="passkey-title">Bu cihazda şifresiz girişi açmak ister misiniz?</DialogTitle>
        <DialogContent>
          <Box
            aria-hidden="true"
            sx={{
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              gap: 3,
              py: 2,
              mb: 2,
              borderRadius: 3,
              bgcolor: "#F1F6FC",
              color: "#103B66",
            }}
          >
            <Box
              sx={{
                display: "grid",
                placeItems: "center",
                width: 64,
                height: 64,
                border: "3px solid #C8A24A",
                borderRadius: 2,
                position: "relative",
                "&::before, &::after": {
                  content: '""',
                  position: "absolute",
                  bgcolor: "#F1F6FC",
                },
                "&::before": { inset: "-3px 12px" },
                "&::after": { inset: "12px -3px" },
              }}
            >
              <FaceRoundedIcon sx={{ fontSize: 48, zIndex: 1 }} />
            </Box>
            <FingerprintRoundedIcon sx={{ fontSize: 64 }} />
          </Box>
          <DialogContentText id="passkey-description">
            Sonraki girişlerinizde Face ID, parmak izi veya cihaz PIN’inizi kullanabilirsiniz.
            Şimdi istemezseniz bir sonraki şifreli girişinizde tekrar soracağız.
          </DialogContentText>
          {offer?.error && <Alert severity="error" sx={{ mt: 2 }}>{offer.error}</Alert>}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2, flexWrap: "wrap", gap: 1 }}>
          <Button disabled={offer?.saving} onClick={finishSignIn} sx={{ textTransform: "none" }}>
            Şimdi değil
          </Button>
          <Button variant="contained" disabled={offer?.saving} onClick={createPasskey}
            sx={{ textTransform: "none", bgcolor: "#111827" }}>
            {offer?.saving ? "Açılıyor..." : "Şifresiz girişi aç"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default SignIn;
