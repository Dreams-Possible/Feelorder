import type { ReactNode } from "react";

import "./Container.css";

// 限定框架区域可以使用的 HTML 标签。
type ContainerTag = "section" | "aside" | "nav" | "main" | "div" | "footer";

// 由调用方指定区域的语义标签、无障碍名称、样式类和内容。
interface ContainerProps {
  as: ContainerTag;
  name: string;
  className: string;
  children?: ReactNode;
}

// 容器的基组件：所有区域共用同一套语义和布局入口。
export function Container(
  {
    as: Tag,
    name,
    className,
    children,
  }: ContainerProps,
) {
  const containerClassName = `container ${className}`;

  return (
    <Tag
      className={containerClassName}
      aria-label={name}
    >
      {children}
    </Tag>
  );
}
