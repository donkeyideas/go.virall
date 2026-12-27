// @govirall/ui-web -- React component library
export { cn } from './utils';

// Primitives
export { Button, buttonVariants, type ButtonProps } from './primitives/Button';
export { Input, type InputProps } from './primitives/Input';
export { Card, type CardProps } from './primitives/Card';
export { Badge, badgeVariants, type BadgeProps } from './primitives/Badge';
export { EmptyState } from './primitives/EmptyState';
export { ThemedSelect } from './primitives/ThemedSelect';
export { AccountPicker, type AccountOption } from './primitives/AccountPicker';

// Compound (dashboard)
export { DashboardShell } from './compound/DashboardShell';
export { Sidebar } from './compound/Sidebar';
export { Masthead } from './compound/Masthead';
export { TopBar } from './compound/TopBar';
export { KpiCard } from './compound/KpiCard';
export { PulseBar } from './compound/PulseBar';
export { ScoreGauge } from './compound/ScoreGauge';
export { StrategistCard } from './compound/StrategistCard';
export { GrowthChart } from './compound/GrowthChart';
export { PlatformsList } from './compound/PlatformsList';
export { ActionCard } from './compound/ActionCard';
export { WinCard } from './compound/WinCard';
export { QuickActions } from './compound/QuickActions';
export { NotificationBell } from './compound/NotificationPanel';
export { MobileDrawer } from './compound/MobileDrawer';
export { ModeSwitch } from './compound/ModeSwitch';
export { NAV_ITEMS, isActive, applyModeNow, type AppearanceMode } from './compound/nav';
