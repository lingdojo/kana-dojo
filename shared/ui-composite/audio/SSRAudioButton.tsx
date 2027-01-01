'use client';

import AudioButton from './AudioButton';

interface SSRAudioButtonProps {
  text: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'default' | 'minimal' | 'icon-only';
  disabled?: boolean;
  onPlay?: () => void;
  onStop?: () => void;
  autoPlay?: boolean;
  autoPlayTrigger?: string | number;
}

const SSRAudioButton: React.FC<SSRAudioButtonProps> = props => {
  return <AudioButton {...props} />;
};

export default SSRAudioButton;
