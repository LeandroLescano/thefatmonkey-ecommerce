import React from "react";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ProductCard from "./product-card";

test("renders the product name and stock from its snapshot", () => {
  const productData = {
    category: "Juguetes",
    description: "Peluche de prueba",
    discount: 0,
    img: ["peluche.jpg"],
    name: "Peluche Monkey",
    price: 2500,
    stock: 3,
  };
  const product = {
    key: "peluche-monkey",
    val: () => productData,
  };

  const { getByText } = render(
    <MemoryRouter>
      <ProductCard product={product} show="" />
    </MemoryRouter>
  );

  expect(getByText("Peluche Monkey")).not.toBeNull();
  expect(getByText("Stock: 3 unidad(es)")).not.toBeNull();
});
