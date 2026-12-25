import React, { useState, useEffect } from 'react';
import { Box, TextField, Button, Grid, CircularProgress, Alert } from '@mui/material';
import { motion } from 'framer-motion';
import SaveIcon from '@mui/icons-material/Save';
import { MyProfile, UpdateMyAccountRequest } from '../types';
import { apiUpdateMyAccount } from '../api';
import { digitsOnly, maskPhoneBR, maskCPF } from '../../../utils/masks';
import { isValidEmail, normalizeEmail, isValidCPF } from '../../../utils/validators';
import { FORM_VALIDATION_MESSAGES } from '@/constants/errorMessages';
import { AUTH_SUCCESS_MESSAGES } from '@/constants/successMessages';

interface ProfileEditFormProps {
  profile: MyProfile | null;
  onUpdate: () => void;
  onError: (error: string) => void;
}

const ProfileEditForm: React.FC<ProfileEditFormProps> = ({ profile, onUpdate, onError }) => {
  const [formData, setFormData] = useState<UpdateMyAccountRequest>({
    name: '',
    email: '',
    phone: '',
    cpf: '',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof UpdateMyAccountRequest, string>>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (profile) {
      setFormData({
        name: profile.name || '',
        email: profile.email || '',
        phone: maskPhoneBR(profile.phone || ''),
        cpf: maskCPF(profile.cpf || ''),
      });
    }
  }, [profile]);

  const validate = (): boolean => {
    const newErrors: Partial<Record<keyof UpdateMyAccountRequest, string>> = {};

    if (!formData.name || !formData.name.trim()) {
      newErrors.name = FORM_VALIDATION_MESSAGES.REQUIRED_FIELD;
    } else {
      const parts = formData.name.trim().split(/\s+/);
      if (parts.length < 2) {
        newErrors.name = 'Digite seu nome e sobrenome';
      } else if (parts.length < 3) {
        newErrors.name = 'Digite seu nome completo (mínimo 3 nomes)';
      }
    }

    if (!formData.email || !formData.email.trim()) {
      newErrors.email = FORM_VALIDATION_MESSAGES.REQUIRED_FIELD;
    } else if (!isValidEmail(formData.email)) {
      newErrors.email = FORM_VALIDATION_MESSAGES.INVALID_EMAIL;
    }

    const phoneDigits = digitsOnly(formData.phone);
    if (!phoneDigits) {
      newErrors.phone = FORM_VALIDATION_MESSAGES.REQUIRED_FIELD;
    } else {
      const isWithCC = phoneDigits.startsWith('55') && phoneDigits.length > 11;
      const lenOk = isWithCC
        ? phoneDigits.length === 12 || phoneDigits.length === 13
        : phoneDigits.length === 10 || phoneDigits.length === 11;
      if (!lenOk) newErrors.phone = FORM_VALIDATION_MESSAGES.INVALID_PHONE;
    }

    if (formData.cpf) {
      if (!isValidCPF(formData.cpf)) {
        newErrors.cpf = FORM_VALIDATION_MESSAGES.INVALID_CPF;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccess(false);
    onError('');

    if (!validate()) {
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: UpdateMyAccountRequest = {
        name: formData.name ? formData.name.trim() : undefined,
        email: formData.email ? normalizeEmail(formData.email) : undefined,
        phone: digitsOnly(formData.phone) || undefined,
        cpf: digitsOnly(formData.cpf) || undefined,
      };

      Object.keys(payload).forEach(
        (key) =>
          payload[key as keyof UpdateMyAccountRequest] === undefined &&
          delete payload[key as keyof UpdateMyAccountRequest]
      );

      if (Object.keys(payload).length === 0) {
        onError('Nenhuma alteração detectada para enviar.');
        setIsSubmitting(false);
        return;
      }

      await apiUpdateMyAccount(payload);
      setSuccess(true);
      onUpdate();
      setTimeout(() => setSuccess(false), 3000);
    } catch (err: unknown) {
      const errorData = (err as { response?: { data?: { message?: string; field?: string } } })
        ?.response?.data;
      const errorMessage = errorData?.message || 'Erro ao atualizar perfil';
      const errorField = errorData?.field;

      onError(errorMessage);

      if (errorField === 'cpf') {
        setErrors({ cpf: errorMessage });
      } else if (errorField === 'email') {
        setErrors({ email: errorMessage });
      } else {
        if (errorMessage.toLowerCase().includes('cpf')) {
          setErrors({ cpf: errorMessage });
        } else if (
          errorMessage.toLowerCase().includes('email') ||
          errorMessage.includes('já está em uso')
        ) {
          setErrors({ email: errorMessage });
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!profile) {
    return (
      <Box
        data-testid="profile-profile-edit-form"
        sx={{ display: 'flex', justifyContent: 'center', py: 4 }}
      >
        <CircularProgress />
      </Box>
    );
  }

  return (
    <motion.div
      data-testid="profile-profile-edit-form"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <Box sx={{ width: '100%' }}>
        <form onSubmit={handleSubmit}>
          <Grid container spacing={2}>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Nome Completo"
                value={formData.name}
                onChange={(e) => {
                  setFormData({ ...formData, name: e.target.value });
                  const v = e.target.value;
                  const parts = v.trim().split(/\s+/);

                  if (!v.trim())
                    setErrors({ ...errors, name: FORM_VALIDATION_MESSAGES.REQUIRED_FIELD });
                  else if (parts.length < 2)
                    setErrors({ ...errors, name: 'Digite seu nome e sobrenome' });
                  else if (parts.length < 3)
                    setErrors({ ...errors, name: 'Digite seu nome completo (mínimo 3 nomes)' });
                  else if (errors.name) setErrors({ ...errors, name: undefined });
                }}
                onBlur={() => {
                  const v = formData.name || '';
                  const parts = v.trim().split(/\s+/);

                  if (!v.trim())
                    setErrors({ ...errors, name: FORM_VALIDATION_MESSAGES.REQUIRED_FIELD });
                  else if (parts.length < 2)
                    setErrors({ ...errors, name: 'Digite seu nome e sobrenome' });
                  else if (parts.length < 3)
                    setErrors({ ...errors, name: 'Digite seu nome completo (mínimo 3 nomes)' });
                }}
                error={!!errors.name}
                helperText={errors.name}
                required
                sx={{
                  '& .MuiOutlinedInput-root': {
                    '&:hover fieldset': {
                      borderColor: 'primary.main',
                    },
                  },
                }}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                type="email"
                label="Email"
                value={formData.email}
                onChange={(e) => {
                  setFormData({ ...formData, email: e.target.value });
                  const v = e.target.value;
                  if (!v.trim())
                    setErrors({ ...errors, email: FORM_VALIDATION_MESSAGES.REQUIRED_FIELD });
                  else if (!isValidEmail(v))
                    setErrors({ ...errors, email: FORM_VALIDATION_MESSAGES.INVALID_EMAIL });
                  else if (errors.email) setErrors({ ...errors, email: undefined });
                }}
                onBlur={() => {
                  const v = formData.email || '';
                  if (!v.trim())
                    setErrors({ ...errors, email: FORM_VALIDATION_MESSAGES.REQUIRED_FIELD });
                  else if (!isValidEmail(v))
                    setErrors({ ...errors, email: FORM_VALIDATION_MESSAGES.INVALID_EMAIL });
                }}
                error={!!errors.email}
                helperText={errors.email}
                required
                sx={{
                  '& .MuiOutlinedInput-root': {
                    '&:hover fieldset': {
                      borderColor: 'primary.main',
                    },
                  },
                }}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                type="tel"
                label="Telefone"
                inputMode="numeric"
                value={maskPhoneBR(formData.phone || '')}
                onChange={(e) => {
                  setFormData({ ...formData, phone: maskPhoneBR(e.target.value) });
                  const digits = digitsOnly(e.target.value);
                  if (!digits)
                    setErrors({ ...errors, phone: FORM_VALIDATION_MESSAGES.REQUIRED_FIELD });
                  else {
                    const isWithCC = digits.startsWith('55') && digits.length > 11;
                    const lenOk = isWithCC
                      ? digits.length === 12 || digits.length === 13
                      : digits.length === 10 || digits.length === 11;
                    if (!lenOk)
                      setErrors({ ...errors, phone: FORM_VALIDATION_MESSAGES.INVALID_PHONE });
                    else if (errors.phone) setErrors({ ...errors, phone: undefined });
                  }
                }}
                onBlur={() => {
                  const digits = digitsOnly(formData.phone);
                  if (!digits)
                    setErrors({ ...errors, phone: FORM_VALIDATION_MESSAGES.REQUIRED_FIELD });
                  else {
                    const isWithCC = digits.startsWith('55') && digits.length > 11;
                    const lenOk = isWithCC
                      ? digits.length === 12 || digits.length === 13
                      : digits.length === 10 || digits.length === 11;
                    if (!lenOk)
                      setErrors({ ...errors, phone: FORM_VALIDATION_MESSAGES.INVALID_PHONE });
                  }
                }}
                error={!!errors.phone}
                helperText={errors.phone}
                placeholder="(DD) 9XXXX-XXXX"
                required
                sx={{
                  '& .MuiOutlinedInput-root': {
                    '&:hover fieldset': {
                      borderColor: 'primary.main',
                    },
                  },
                }}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="CPF"
                value={formData.cpf}
                placeholder="000.000.000-00"
                onChange={(e) => {
                  setFormData({ ...formData, cpf: maskCPF(e.target.value) });
                  if (e.target.value && !isValidCPF(e.target.value)) {
                    setErrors({ ...errors, cpf: FORM_VALIDATION_MESSAGES.INVALID_CPF });
                  } else {
                    setErrors({ ...errors, cpf: undefined });
                  }
                }}
                error={!!errors.cpf}
                helperText={errors.cpf}
                inputProps={{ maxLength: 14 }}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    '&:hover fieldset': {
                      borderColor: 'primary.main',
                    },
                  },
                }}
              />
            </Grid>

            {success && (
              <Grid item xs={12}>
                <Alert severity="success">{AUTH_SUCCESS_MESSAGES.PROFILE_UPDATED}</Alert>
              </Grid>
            )}

            <Grid item xs={12}>
              <Box sx={{ display: 'flex', justifyContent: { xs: 'stretch', sm: 'flex-end' } }}>
                <Button
                  type="submit"
                  variant="contained"
                  size="small"
                  startIcon={
                    isSubmitting ? (
                      <CircularProgress size={16} color="inherit" />
                    ) : (
                      <SaveIcon fontSize="small" />
                    )
                  }
                  disabled={isSubmitting}
                  sx={{
                    width: { xs: '100%', sm: 'auto' },
                    minHeight: 48,
                    px: 3,
                    py: 1,
                    borderRadius: 1.5,
                    textTransform: 'none',
                    fontWeight: 600,
                    background: 'linear-gradient(135deg, #1976d2 0%, #1565c0 100%)',
                  }}
                >
                  {isSubmitting ? 'Salvando...' : 'Salvar'}
                </Button>
              </Box>
            </Grid>
          </Grid>
        </form>
      </Box>
    </motion.div>
  );
};

export default ProfileEditForm;
