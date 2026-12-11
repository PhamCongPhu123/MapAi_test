import LanguageSwitcher from './LanguageSwitcher'
import { useI18n } from '../i18n/useI18n'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuth } from '../hooks/useAuth';
import { OFFLINE_TOOLKIT_PATH } from '../features/offline-toolkit/config'
import { TRIP_PLANNER_PATH } from '../features/trip-planner/config'
import { VISUAL_TRANSLATOR_PATH } from '../features/visual-translator/config'
import { TRAVEL_PASSPORT_PATH } from '../features/travel-passport/config'

import { 
  Map, 
  Menu,
  LogIn, 
  Search, 
  Bell, 
  Compass,
  CalendarDays,
  BookOpen,
  ScanText,
  Zap, 
  MapIcon, 
  ChevronDown,
  LogOut,
  User,
  ShieldCheck,
  ShieldPlus
} from 'lucide-react'
import { useState } from 'react'

const Header = () => {
  const { t } = useI18n()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { user, logout } = useAuth()
  const [showUserMenu, setShowUserMenu] = useState(false)
  const [showNav, setShowNav] = useState(false)

  const handleLogout = () => {
    logout()
    navigate("/login")
    setShowUserMenu(false)
  }

  const getRoleLabel = (role) => {
    return t(role === 'Admin' || role == 0 ? 'Quản trị viên' : 'Người dùng');
  };

  const isAdmin = user?.role === 'Admin' || user?.role == 0;

  return (
    <motion.header 
      initial={{ y: -50, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="app-header fixed top-0 w-full z-50 bg-slate-950/60 backdrop-blur-2xl border-b border-white/5 px-2 sm:px-4 xl:px-8 flex justify-between items-center transition-all duration-300"
    >
      {/* Left: Logo & Brand */}
      <div className="flex items-center gap-5">
        <Link
          to="/" aria-label={t("Về trang chủ MapAI")}
          className="flex items-center gap-2.5 cursor-pointer group/logo" 
          onClick={() => setShowNav(false)}
        >
          <motion.div 
            whileHover={{ scale: 1.05, rotate: 5 }}
            className="w-9 h-9 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/20"
          >
            <Map className="text-white w-5 h-5" />
          </motion.div>
          <div className="hidden min-[390px]:flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="text-sm sm:text-lg font-black tracking-tighter text-white group-hover/logo:text-blue-400 transition-colors">
                MapAI
              </span>
              <span className="hidden sm:inline px-1.5 py-0.5 rounded-md bg-blue-500/10 border border-blue-500/20 text-[7px] font-black text-blue-400 uppercase tracking-widest">Beta</span>
            </div>
            <span className="hidden sm:inline text-[7px] font-black text-slate-500 uppercase tracking-[0.2em] -mt-0.5">{t("Dẫn đường thông minh")}</span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav aria-label={t("Điều hướng chính")} className="hidden xl:flex items-center gap-4">
          {[
            { name: t("Khám phá"), icon: Compass, path: '/explore' },
            { name: t("Tính năng"), icon: Zap, path: '/#features' },
            { name: t("Bản đồ"), icon: MapIcon, path: '/map' },
            { name: t("Lịch trình"), icon: CalendarDays, path: TRIP_PLANNER_PATH },
          ].map((item) => (
            <button 
              key={item.path}
              aria-current={pathname === item.path ? 'page' : undefined}
              onClick={() => {
                if (item.path.startsWith('/#')) {
                  const id = item.path.split('#')[1];
                  const element = document.getElementById(id);
                  if (element) {
                    element.scrollIntoView({ behavior: 'smooth' });
                  } else {
                    navigate('/');
                    setTimeout(() => {
                      const el = document.getElementById(id);
                      if (el) el.scrollIntoView({ behavior: 'smooth' });
                    }, 100);
                  }
                } else {
                  navigate(item.path);
                }
              }}
              className="flex items-center gap-2 text-[12px] font-bold text-slate-400 aria-[current=page]:text-blue-300 hover:text-white transition-all group cursor-pointer bg-transparent border-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-300"
            >
              <item.icon size={14} className="group-hover:text-blue-500 transition-colors" />
              {item.name}
              <ChevronDown size={10} className="opacity-30 group-hover:opacity-100 transition-opacity" />
            </button>
          ))}
        </nav>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-1 sm:gap-2">
        <NavLink to={TRAVEL_PASSPORT_PATH} onClick={() => setShowNav(false)} aria-label={t("Mở hộ chiếu khám phá")} title={t("Hộ chiếu")}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-amber-300/40 bg-amber-500/15 px-2 sm:px-2.5 text-[12px] font-bold text-amber-100 transition-colors hover:bg-amber-500/30 aria-[current=page]:border-amber-300 aria-[current=page]:bg-amber-500/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200">
          <BookOpen size={18} aria-hidden="true" />
          <span className="hidden xl:inline">{t("Hộ chiếu")}</span>
        </NavLink>
        <NavLink
          to={VISUAL_TRANSLATOR_PATH}
          onClick={() => setShowNav(false)}
          aria-label={t("Quét dịch thực đơn và biển báo")}
          title={t("Quét dịch")}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-indigo-300/40 bg-indigo-500/15 px-2 sm:px-2.5 text-[12px] font-bold text-indigo-100 transition-colors hover:bg-indigo-500/30 aria-[current=page]:border-indigo-300 aria-[current=page]:bg-indigo-500/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-200"
        >
          <ScanText size={18} aria-hidden="true" />
          <span className="hidden xl:inline">{t("Quét dịch")}</span>
        </NavLink>
        <NavLink
          to={OFFLINE_TOOLKIT_PATH}
          onClick={() => setShowNav(false)}
          aria-label={t("Mở sổ tay khẩn cấp")}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-red-400/45 bg-red-500/15 px-2 sm:px-2.5 text-[12px] font-bold text-red-100 transition-colors hover:bg-red-500/30 aria-[current=page]:border-red-400 aria-[current=page]:bg-red-500/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-200"
        >
          <ShieldPlus size={17} aria-hidden="true" />
          <span className="hidden sm:inline">SOS</span>
        </NavLink>
        <div className="hidden min-[1440px]:flex items-center gap-2 border-r border-white/5 pr-5">
          <button aria-label={t("Tìm kiếm")} className="w-8 h-8 rounded-lg hover:bg-white/5 flex items-center justify-center text-slate-400 hover:text-white transition-all">
            <Search size={16} />
          </button>
          <button aria-label={t("Thông báo")} className="w-8 h-8 rounded-lg hover:bg-white/5 flex items-center justify-center text-slate-400 hover:text-white transition-all relative">
            <Bell size={16} />
            <span className="absolute top-2 right-2 w-1.5 h-1.5 bg-blue-600 rounded-full border border-slate-950"></span>
          </button>
        </div>

        <LanguageSwitcher />
        <div className="flex items-center gap-1 sm:gap-2">
          {!user ? (
            <>
              <button 
                onClick={() => navigate("/login")}
                className="hidden sm:flex items-center gap-2 text-[12px] font-bold text-slate-300 hover:text-blue-400 transition-colors"
              >
                <LogIn size={15} /> {t("Đăng nhập")} </button>
              <motion.button 
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => navigate("/register")}
                className="hidden sm:inline-flex whitespace-nowrap px-3 sm:px-5 py-2 bg-white text-slate-950 text-[12px] font-black rounded-xl hover:bg-blue-600 hover:text-white transition-all shadow-xl shadow-white/5"
              >{t("Bắt đầu")} </motion.button>
            </>
          ) : (
            <div className="relative">
              <button
                aria-label={t("Menu tài khoản")} aria-expanded={showUserMenu}
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex items-center gap-3 p-1 sm:pl-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-full transition-all group"
              >
                <div className="flex flex-col items-end hidden sm:flex">
                  <span className="text-[10px] font-black text-white leading-none">{user.fullName || user.name}</span>
                  <span className="text-[8px] font-bold text-slate-500 uppercase tracking-wider">{getRoleLabel(user.role)}</span>
                </div>
                <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center border border-white/20 shadow-lg group-hover:scale-105 transition-transform">
                  <User size={14} className="text-white" />
                </div>
              </button>

              <AnimatePresence>
                {showUserMenu && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    className="absolute right-0 mt-3 w-48 bg-slate-900 border border-white/10 rounded-2xl shadow-2xl py-2 z-50 overflow-hidden backdrop-blur-xl"
                  >
                    <div className="px-4 py-3 border-b border-white/5 sm:hidden">
                      <p className="text-[12px] font-black text-white">{user.fullName || user.name}</p>
                      <p className="text-[10px] text-slate-500">{user.email}</p>
                    </div>

                    {isAdmin && (
                      <button 
                        onClick={() => { navigate("/admin/dashboard"); setShowUserMenu(false); }}
                        className="w-full px-4 py-2.5 text-left text-[12px] font-black text-blue-400 hover:bg-blue-400/10 flex items-center gap-2.5 transition-colors"
                      >
                        <ShieldCheck size={14} /> {t("Bảng quản trị")} </button>
                    )}

                    <button 
                      onClick={() => { navigate("/profile"); setShowUserMenu(false); }}
                      className="w-full px-4 py-2.5 text-left text-[12px] font-bold text-slate-300 hover:bg-white/5 hover:text-white flex items-center gap-2.5 transition-colors"
                    >
                      <User size={14} className="text-blue-500" /> {t("Hồ sơ cá nhân")} </button>
                    <button className="w-full px-4 py-2.5 text-left text-[12px] font-bold text-slate-300 hover:bg-white/5 hover:text-white flex items-center gap-2.5 transition-colors">
                      <MapIcon size={14} className="text-indigo-500" /> {t("Bản đồ của tôi")} </button>
                    <div className="h-[1px] bg-white/5 my-1"></div>
                    <button 
                      onClick={handleLogout}
                      className="w-full px-4 py-2.5 text-left text-[12px] font-bold text-rose-400 hover:bg-rose-500/10 flex items-center gap-2.5 transition-colors"
                    >
                      <LogOut size={14} /> {t("Đăng xuất")} </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
          
          <button type="button" onClick={() => setShowNav(!showNav)}
            aria-expanded={showNav} aria-controls="mapai-mobile-nav"
            aria-label={t(showNav ? "Đóng menu điều hướng" : "Mở menu điều hướng")}
            className="xl:hidden flex shrink-0 items-center justify-center min-h-11 w-9 text-white bg-white/5 rounded-lg border border-white/10">
            <Menu size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
      {showNav && (
        <nav id="mapai-mobile-nav" className="absolute top-full right-2 grid min-w-48 gap-1 rounded-xl border border-slate-700 bg-slate-950 p-2 shadow-xl xl:hidden"
          aria-label={t("Điều hướng chính")}>
          {[
            ["/explore", "Khám phá"], ["/map", "Bản đồ"], [TRIP_PLANNER_PATH, "Lịch trình"],
            ...(!user ? [["/login", "Đăng nhập"], ["/register", "Yêu cầu cấp quyền"]] : []),
          ].map(([path, label]) => (
            <NavLink to={path} key={path} onClick={() => setShowNav(false)} className="rounded-lg px-3 py-2.5 text-sm text-slate-100 hover:bg-slate-800 aria-[current=page]:bg-blue-500/15 aria-[current=page]:text-blue-200">
              {t(label)}
            </NavLink>
          ))}
        </nav>
      )}
    </motion.header>
  )
}

export default Header
