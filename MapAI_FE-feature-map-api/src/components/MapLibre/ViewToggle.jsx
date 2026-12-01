import { useI18n } from '../../i18n/useI18n'
import React from 'react';
import { Box, Layers } from 'lucide-react';

const ViewToggle = ({ is3D, onToggle }) => {
  const { t } = useI18n()
  return (
    <button 
      onClick={onToggle} 
      className={`flex items-center gap-4 px-8 py-4 rounded-[2rem] backdrop-blur-2xl border transition-all shadow-2xl font-black text-[10px] uppercase tracking-[0.2em] ${
        is3D ? 'bg-slate-900 text-white border-white/20' : 'bg-white text-slate-900 border-white/20'
      }`}
    >
      {is3D ? <Box size={18} /> : <Layers size={18} />} 
      {is3D ? t("Góc nhìn 3D") : t("Góc nhìn 2D")}
    </button>
  );
};

export default ViewToggle;
