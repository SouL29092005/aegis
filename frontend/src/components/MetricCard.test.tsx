import { render, screen } from "@testing-library/react";
import { Activity } from "lucide-react";
import { describe, expect, it } from "vitest";
import { MetricCard } from "./MetricCard";

describe("MetricCard", () => {
  it("renders a live metric and its context", () => {
    render(<MetricCard label="Enrolled people" value={4} note="Consenting profiles" icon={Activity} />);
    expect(screen.getByText("Enrolled people")).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
    expect(screen.getByText("Consenting profiles")).toBeInTheDocument();
  });
});
