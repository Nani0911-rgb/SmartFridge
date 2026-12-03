import { useId } from 'react'
import { Input, type InputProps } from '@/components/ui/Input'
import type { Ingredient } from '@/types/food'

interface IngredientNameFieldProps extends Omit<InputProps, 'list'> {
  /** A választható alapanyagok: gépelés közben ajánlatként jelennek meg (datalist). */
  ingredients: Ingredient[]
}

/**
 * Név mező alapanyag-ajánlással: választható a listából, de szabad szöveg is beírható.
 * A hűtőtétel-űrlap és a bevásárlólista beviteli sora is ezt használja.
 */
export function IngredientNameField({ ingredients, ...props }: IngredientNameFieldProps) {
  const datalistId = useId()

  return (
    <>
      <Input list={datalistId} autoComplete="off" {...props} />
      <datalist id={datalistId}>
        {ingredients.map((option) => (
          <option key={option.id} value={option.name} />
        ))}
      </datalist>
    </>
  )
}
