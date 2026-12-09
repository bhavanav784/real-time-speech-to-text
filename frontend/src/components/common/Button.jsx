export default function Button({ variant = 'secondary', icon: Icon, children, className = '', ...rest }) {
  return (
    <button type="button" className={`btn btn--${variant} ${className}`} {...rest}>
      {Icon && <Icon size={16} aria-hidden="true" />}
      {children}
    </button>
  );
}
