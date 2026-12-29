export default function Card({ as: Tag = "div", className = "", children, ...rest }) {
  return (
    <Tag
      className={`bg-surface border border-line rounded-2xl shadow-sm ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
}
